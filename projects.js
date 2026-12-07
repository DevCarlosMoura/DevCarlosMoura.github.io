'use strict';

const owner = 'DevCarlosMoura';
const api = 'https://api.github.com';
const cards = document.querySelectorAll('[data-repo], [data-readme-local]');
const dialog = document.querySelector('#readme-dialog');
const readmeTitle = document.querySelector('#readme-title');
const readmeStatus = document.querySelector('#readme-status');
const readmeContent = document.querySelector('#readme-content');
const readmeOriginal = document.querySelector('#readme-original');
const readmeFooter = document.querySelector('.readme-footer');
const readmeCache = new Map();
const allowed = new Set('A ABBR B BLOCKQUOTE BR CAPTION CODE DD DEL DETAILS DIV DL DT EM H1 H2 H3 H4 H5 H6 HR I IMG KBD LI OL P PRE S SAMP SMALL SPAN STRONG SUB SUMMARY SUP TABLE TBODY TD TH THEAD TR UL'.split(' '));
const discarded = new Set('SCRIPT STYLE IFRAME OBJECT EMBED SVG MATH TEMPLATE FORM INPUT BUTTON LINK META'.split(' '));
const imageHosts = new Set(['github.com', 'raw.githubusercontent.com', 'user-images.githubusercontent.com', 'githubusercontent.com', 'camo.githubusercontent.com', 'img.shields.io']);
let activeReadme;

function fetchGithub(path, accept = 'application/vnd.github+json') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  return fetch(api + path, { headers: { Accept: accept }, signal: controller.signal })
    .then(response => {
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      return accept.includes('.html') ? response.text() : response.json();
    })
    .finally(() => clearTimeout(timeout));
}

function anchorId(hash) {
  let value;
  try { value = decodeURIComponent(hash.replace(/^#/, '')); }
  catch { return ''; }
  return value && /^[\p{L}\p{N}_.:-]+$/u.test(value) ? `project-readme-${value}` : '';
}

function safeUrl(value, base) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch { return null; }
}

function renderedReadme(html, repo, branch) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const fragment = document.createDocumentFragment();
  const base = `https://github.com/${owner}/${repo}/blob/${encodeURIComponent(branch)}/`;
  const imageBase = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/`;

  function appendSafe(node, destination) {
    if (node.nodeType === Node.TEXT_NODE) {
      destination.append(document.createTextNode(node.nodeValue));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || discarded.has(node.tagName)) return;
    const element = allowed.has(node.tagName) ? document.createElement(node.tagName.toLowerCase()) : null;
    if (element) {
      const id = anchorId(node.id);
      if (id) element.id = id;
      if (node.tagName === 'A') {
        const href = node.getAttribute('href');
        if (href?.startsWith('#')) {
          const anchor = anchorId(href);
          if (anchor) element.href = `#${anchor}`;
        } else {
          const url = safeUrl(href, base);
          if (url) {
            element.href = url.href;
            element.target = '_blank';
            element.rel = 'noopener noreferrer';
          }
        }
      } else if (node.tagName === 'IMG') {
        const url = safeUrl(node.getAttribute('src'), imageBase);
        const alt = node.getAttribute('alt') || '';
        if (!url || !imageHosts.has(url.hostname)) {
          if (alt) destination.append(document.createTextNode(alt));
          return;
        }
        element.src = url.href;
        element.alt = alt;
        element.loading = 'lazy';
        element.referrerPolicy = 'no-referrer';
      } else if (node.tagName === 'DETAILS') {
        element.open = node.hasAttribute('open');
      }
      destination.append(element);
    }
    for (const child of node.childNodes) appendSafe(child, element || destination);
  }

  for (const child of template.content.childNodes) appendSafe(child, fragment);
  return fragment;
}

function readmeFromGithub(path) {
  if (!readmeCache.has(path)) {
    const pending = fetchGithub(path + '/readme', 'application/vnd.github.html+json')
      .then(html => {
        if (!html.trimStart().startsWith('<')) throw new Error('No rendered README was returned');
        return html;
      })
      .catch(error => {
        readmeCache.delete(path);
        throw error;
      });
    readmeCache.set(path, pending);
  }
  return readmeCache.get(path);
}

function showReadme(card, path) {
  const local = card.dataset.readmeLocal;
  const repo = card.dataset.repo || local;
  const request = Symbol(repo);
  const snapshot = globalThis.portfolioReadmes?.[local || repo];
  activeReadme = request;
  readmeTitle.textContent = card.querySelector('h3').textContent;
  readmeFooter.hidden = Boolean(local);
  if (!local) readmeOriginal.href = card.querySelector('[data-readme]').href;
  readmeStatus.textContent = local ? 'Resumo público do projeto.' : 'Buscando a versão atual no GitHub.';
  readmeContent.replaceChildren();
  if (snapshot) readmeContent.append(renderedReadme(snapshot, repo, card.dataset.branch));
  dialog.showModal();
  dialog.scrollTop = 0;

  if (local) return;
  readmeFromGithub(path).then(html => {
    if (!dialog.open || activeReadme !== request) return;
    readmeContent.replaceChildren(renderedReadme(html, repo, card.dataset.branch));
    readmeStatus.textContent = 'Versão atual do GitHub.';
  }).catch(() => {
    if (!dialog.open || activeReadme !== request) return;
    readmeStatus.textContent = snapshot ? 'Cópia incluída no portfólio.' : 'README temporariamente indisponível.';
  });
}

for (const card of cards) {
  const repo = card.dataset.repo;
  const path = repo ? `/repos/${owner}/${encodeURIComponent(repo)}` : null;
  if (path) {
    const language = card.querySelector('[data-language]');
    fetchGithub(path).then(repository => {
      if (typeof repository.language === 'string' && repository.language.trim()) {
        language.textContent = repository.language;
      }
      if (typeof repository.default_branch === 'string' && repository.default_branch.trim()) {
        card.dataset.branch = repository.default_branch;
      }
    }).catch(() => {});
  }

  if (typeof dialog.showModal === 'function') {
    const trigger = card.querySelector('[data-readme]');
    trigger.hidden = false;
    trigger.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showReadme(card, path);
    });
  }
}
