# Ilustrações dos personagens

Cada personagem usa três arquivos, nomeados com o `id` dele (o mesmo de
`src/game/data/characters.ts` na API):

| Arquivo | O que é | Tamanho usado hoje |
| --- | --- | --- |
| `<id>.webp` | Corpo inteiro, **fundo transparente**. Aparece no campo de batalha. | 840 de altura |
| `<id>-face.webp` | Rosto, quadrado, fundo transparente. Aparece na fila de turnos. | 160 x 160 |
| `<id>-card.webp` | Busto, quadrado, fundo transparente. Aparece na escolha de time. | 560 x 560 |

Quem se transforma (o Druida) tem também os arquivos de cada forma, com o id
da forma depois do id do personagem: `druida-urso.webp` e `druida-urso-face.webp`,
`druida-lobo.webp` e `druida-lobo-face.webp`. A forma não precisa de `-card`
(na escolha de time aparece a forma original). Se faltar o arquivo de uma
forma, a tela usa o do personagem. Bicho de quatro patas fica mais baixo que
uma pessoa, mas o arquivo tem os mesmos 840 de altura, com o espaço de cima vazio.

Uma invocação (o Guerreiro Esqueleto do Necromante) é uma unidade com id
próprio: usa `esqueleto.webp` e `esqueleto-face.webp`, sem `-card`, porque não
aparece na escolha de time.

Para acrescentar um personagem, salve os arquivos aqui com o id certo. Não é
preciso mexer em código. Também vale `.png`.

Cuidados para a figura combinar com as outras:

- personagem olhando para a **direita** (o time inimigo é espelhado pela tela);
- corpo inteiro, com os **pés encostados na borda de baixo** da imagem: é ali que fica o chão;
- o **corpo no centro da largura** (se a arma ou a capa sobram para um lado, deixe a mesma sobra vazia do outro);
- a mesma escala das atuais: uma pessoa em pé ocupa quase toda a altura.

## Animações

Os golpes e as magias são sequências de quadros em `frames/<id>/`
(`melee-01.webp`, `melee-02.webp`...). Veja `frames/README.md`.

Aqui ficam só as poses da invocação surgindo e da transformação:

| Arquivo | Quando aparece |
| --- | --- |
| `<id>-pose-rise-1.webp`, `-rise-2`, `-rise-3` | Invocação surgindo em campo (o Guerreiro Esqueleto): saindo do chão, de joelhos e em guarda, antes da figura parada. |
| `<id>-<forma>-pose-shift-0.webp`, `-shift-1`, `-shift-2` | Transformação (o Druida virando urso ou lobo), nos arquivos da forma nova: o personagem como está parado, virando o bicho e quase bicho, antes da figura parada da forma. |
