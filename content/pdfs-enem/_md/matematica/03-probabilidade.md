# Probabilidade

## 1. Conceitos básicos

Probabilidade mede a chance de um evento acontecer: **P = casos favoráveis / casos possíveis**. O resultado é um número entre 0 (impossível) e 1 (certo), muitas vezes expresso em porcentagem.

- **Espaço amostral:** o conjunto de todos os resultados possíveis.
- **Evento:** um subconjunto do espaço amostral.
- **Evento complementar:** P(não A) = 1 - P(A).

> **Exemplo:** ao lançar um dado, a probabilidade de sair um número par é 3/6 = 1/2 = 50%, pois há 3 casos favoráveis (2, 4, 6) em 6 possíveis.

## 2. Probabilidade da união e da interseção

- **Eventos mutuamente exclusivos:** P(A ∪ B) = P(A) + P(B).
- **Caso geral:** P(A ∪ B) = P(A) + P(B) - P(A ∩ B).
- **Eventos independentes:** P(A ∩ B) = P(A) × P(B).
- **Eventos dependentes:** a ocorrência de um altera a probabilidade do outro.

> **Exemplo:** tirar uma carta de um baralho: P(ser copas ou ser rei) = 13/52 + 4/52 - 1/52 = 16/52 = 4/13. Subtraímos o rei de copas, contado duas vezes.

## 3. Probabilidade condicional

A probabilidade de A dado que B ocorreu é **P(A|B) = P(A ∩ B) / P(B)**. O espaço amostral "encolhe" para os casos em que B já aconteceu.

> **Exemplo:** em uma urna com 3 bolas vermelhas e 2 azuis, retira-se uma bola azul (sem reposição). A probabilidade de a segunda ser vermelha é 3/4, pois restam 4 bolas, 3 vermelhas.

## 4. Análise combinatória: contando os casos

Para calcular probabilidades, muitas vezes é preciso contar casos — entra a análise combinatória.

- **Princípio multiplicativo:** se uma escolha tem m opções e outra tem n, há m × n combinações.
- **Permutação:** P(n) = n! — ordenar n elementos distintos.
- **Arranjo:** A(n, p) = n! / (n - p)! — ordenar p de n elementos.
- **Combinação:** C(n, p) = n! / [p! (n - p)!] — escolher p de n, sem importar a ordem.

> **Exemplo:** de quantas formas 3 pessoas podem sentar em 5 cadeiras? Arranjo: A(5,3) = 5 × 4 × 3 = 60 formas. E uma comissão de 3 pessoas entre 5? Combinação: C(5,3) = 10 formas.

## 5. Erros comuns no ENEM

- **Confundir arranjo e combinação:** se a ordem importa, é arranjo; se não importa, é combinação.
- **Esquecer de subtrair a interseção** na união de eventos não exclusivos.
- **Tratar eventos dependentes como independentes** (retiradas sem reposição).
- **Confundir "pelo menos um" com "exatamente um":** "pelo menos um" se resolve pelo complementar: 1 - P(nenhum).

## Questões de fixação
1. Uma moeda é lançada 3 vezes. A probabilidade de sair exatamente 2 caras é:
a) 3/4
b) 1/8
c) 5/8
d) 1/2
e) 3/8
2. De uma urna com 5 bolas brancas e 3 pretas, retira-se uma bola. A probabilidade de ser branca é:
a) 5/3
b) 1/2
c) 3/8
d) 3/5
e) 5/8
3. Quantos anagramas podem ser formados com as letras da palavra "ENEM"?
a) 18
b) 12
c) 4
d) 24
e) 6
4. Dois dados são lançados. A probabilidade de a soma ser 7 é:
a) 1/4
b) 1/12
c) 1/6
d) 5/36
e) 7/36
5. Em uma turma de 30 alunos, 18 gostam de matemática e 12 gostam de física, sendo que 5 gostam das duas. Escolhendo um aluno ao acaso, a probabilidade de ele gostar de matemática ou de física é:
a) 5/12
b) 2/3
c) 1/2
d) 5/6
e) 7/10

## Gabarito comentado

1. **Letra E.** Casos favoráveis: CCK, CKC, KCC = 3. Casos possíveis: 2³ = 8. P = 3/8.
2. **Letra E.** 5 bolas brancas em 8 totais: 5/8.
3. **Letra B.** "ENEM" tem 4 letras com o E repetido 2 vezes: 4!/2! = 12 anagramas.
4. **Letra C.** Somas 7: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1) = 6 casos em 36 possíveis: 6/36 = 1/6.
5. **Letra D.** P(M ∪ F) = 18/30 + 12/30 - 5/30 = 25/30 = 5/6.
