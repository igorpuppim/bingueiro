# Bingueiro

Gerador de cartelas de bingo que roda inteiramente no navegador (HTML, CSS e JavaScript puros, sem build e sem backend). As cartelas ficam salvas no `localStorage`.

## Como funciona

- **Bingo de 90 pedras**, cartela 5×5 com o centro livre (24 números).
- Colunas: **B** 1–18, **I** 19–36, **N** 37–54, **G** 55–72, **O** 73–90.
  São sorteados 5 números distintos por coluna, e 4 na coluna N.
- Clique num número para marcar. Clique de novo para desmarcar (o app pede confirmação).
- **Pedra faltando:** na tela inicial, informe uma pedra que não existe no jogo físico. Ela é trocada,
  em todas as cartelas, por outro número da mesma coluna que ainda não esteja na cartela, e não é usada em cartelas novas.
- Uma cartela marcada como **finalizada** continua na lista, mas não pode mais ser marcada.

## Rodando localmente

Abra o `index.html` no navegador, ou sirva a pasta:

```sh
python3 -m http.server 8000
```

## Publicando no GitHub Pages

Em *Settings → Pages*, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`.
