# Portfólio de Carlos Moura

Site estático no GitHub Pages com projetos de suporte técnico, desenvolvimento full stack e APIs, além de formação e contatos.

## Executar localmente

Abra `index.html` no navegador ou sirva a raiz do repositório com `python -m http.server 8000`.

## Atualizar a seleção

Edite os cartões em `index.html`. Os cartões com `data-repo` consultam a linguagem principal no GitHub. Quando o cartão usa o README público do repositório, `project-readmes.js` guarda uma cópia para uso se a consulta falhar.

Os cartões com `data-readme-local` exibem um resumo público da documentação. A chave do atributo corresponde a uma entrada de `project-readmes.js`. Esses resumos permitem apresentar os projetos com código privado.
