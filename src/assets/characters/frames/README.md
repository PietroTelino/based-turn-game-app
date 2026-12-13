# Quadros de animação

Uma pasta por personagem (ou forma), com o id dele: `frames/espadachim/`,
`frames/druida-urso/`. Dentro, um arquivo por quadro, numerado na ordem:

    melee-01.webp, melee-02.webp, melee-03.webp ...

Pode haver quantos quadros quiser. Não é preciso mexer em código nem em CSS.

| Ação | Quando toca | Se faltar |
| --- | --- | --- |
| `melee` | Golpe corpo a corpo (1,1 s) | — |
| `heavy` | Golpe que gasta energia | usa `melee` |
| `combo` | Golpe de vários acertos | usa `melee` |
| `projectile` | Projétil (0,75 s) | usa `cast` |
| `area` | Habilidade em área (0,75 s) | usa `cast` |
| `cast` | Magia de suporte (0,75 s) | figura parada |

## Regras dos arquivos

- **Todos os quadros do personagem com o mesmo tamanho**, na mesma tela das
  poses antigas (as medidas `--pose-*` dele em `battle.css`). Personagem novo
  precisa desse bloco no CSS, como os outros.
- Pés na mesma altura em todos os quadros, olhando para a direita, fundo transparente.
- Não precisa repetir a figura parada no começo nem no fim: ela já aparece
  antes e depois dos quadros.

## Tempo

Os quadros tocam entre 9% e 86% da ação, todos com a mesma duração. Para
segurar um quadro mais tempo, crie `timing.json` com o peso de cada um:

```json
{ "melee": [2, 1, 1, 3, 2, 2] }
```

O número de pesos tem que ser igual ao de quadros; senão vale a duração igual.

Pontos de referência: no golpe, o dano aparece a ~70% da sequência (o quadro
do impacto deve estar ali); no projétil, o disparo sai a ~43%.

## Quem tem quadros

Deixa de usar as poses de ação (`<id>-pose-windup`, `-strike`, `-cast`...).
As poses da transformação e da invocação (`shift-*`, `rise-*`) continuam valendo.
