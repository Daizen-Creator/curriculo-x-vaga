# Currículo x Vaga · Simulador de ATS

**Veja seu currículo pelos olhos de um ATS e descubra por que ele pode ser descartado antes de chegar a uma pessoa.**

### 👉 [Testar agora](https://daizen-creator.github.io/curriculo-x-vaga/)

![Demonstração: o currículo de exemplo é cortado pelo ATS, o site mostra em que etapa ele parou e o que mudar, e no modo recrutador o corte sobe até a pessoa ser eliminada](docs/demo.gif)

<sub>Demonstração com o currículo de exemplo (fictício) que vem no site. Para gravar de novo: `npm run dev` e depois `node scripts/gravar-demo.mjs`.</sub>

🔒 **Seu currículo não sai do navegador.** Sem IA e sem cadastro. O PDF é lido no seu computador. O único dado que vai para o servidor é o **link da vaga**, quando você pede para buscá-la.

## O que ele faz

| | |
|---|---|
| **Link da vaga** | Cole o link e a descrição é buscada sozinha (Gupy, Vagas.com, Indeed e sites com dados estruturados de vaga). O LinkedIn costuma exigir login; aí é só colar o texto. |
| **Veredito do ATS** | Passa, fica no fundo da lista ou é cortado, com o motivo de cada um. |
| **Ranking** | Pontuação de 0 a 100: palavras-chave (termo usado numa experiência vale mais que numa lista solta), cargo parecido com o da vaga, requisitos e diferenciais. |
| **Modo recrutador** | Mude o corte de palavras-chave e exija o termo exato para ver o resultado mudar na hora. |
| **Filtros eliminatórios** | Tempo mínimo de experiência, idioma, formação e corte de palavras-chave. |
| **Pontos de atenção** | Cargo diferente do da vaga, senioridade, localização em vaga presencial, intervalos sem trabalho, datas sem mês, palavra-chave repetida demais, CPF/estado civil no currículo e nome de arquivo genérico. |
| **Ficha automática** | Os campos que o ATS preenche sozinho a partir do seu PDF e os que ficam vazios. |
| **Leitura do arquivo** | Detecta PDF em imagem, layout em colunas, ícones ilegíveis e seções sem título padrão. |
| **Texto que o ATS leu** | O texto na ordem em que o sistema leu. Em layout de duas colunas, dá para ver tudo misturado. |
| **Compatibilidade** | Nota de 0 a 100 com pesos públicos e o trecho que justifica cada ponto. |
| **Como melhorar** | Sugestões por regra, sem inventar experiência. |

## Por que sem IA?

- **Previsível:** o mesmo currículo sempre recebe o mesmo resultado.
- **Explicável:** cada ponto aponta o trecho da vaga e do currículo.
- **Privado e gratuito:** roda 100% no navegador e não tem custo por uso.

## Rodando localmente

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes do motor de regras
npm run build    # gera o site em dist/
```

**Publicar:**
- **GitHub Pages:** cada push na `main` publica sozinho (`.github/workflows/pages.yml`). Como o Pages só serve arquivos estáticos, a busca pelo link fica desligada e o site pede para colar o texto da vaga.
- **Vercel (versão completa):** importe o repositório na [Vercel](https://vercel.com). A busca de vaga vira a função `api/vaga.ts` automaticamente.

**Segurança da busca:** a função só acessa sites públicos (bloqueia localhost, IPs internos e redirecionamentos para eles), tem tempo limite de 8s, lê no máximo 3 MB e nunca recebe o currículo.

## Como funciona

```
src/
  dados/competencias.json   dicionário de competências e sinônimos
  nucleo/
    texto.ts                normalização e busca de termos inteiros
    vaga.ts                 separa requisitos, diferenciais, anos, idiomas e formação
    curriculo.ts            seções, datas, tempo de experiência e contato
    comparar.ts             nota de compatibilidade e sugestões
    ats.ts                  simulação de leitura, filtros e ranking do ATS
    pdf.ts                  leitura do PDF no navegador (pdf.js)
  componentes/              passos (currículo, vaga, resultado) e abas
servidor/buscarVaga.ts      busca e extração da vaga pelo link
api/vaga.ts                 função da Vercel que expõe a busca
testes/                     testes com Vitest
```

**Pesos da nota:** requisitos obrigatórios 60%, experiência/formação/idiomas 25% e diferenciais 15%. Se a vaga não tiver um dos grupos, o peso dele é redistribuído.

**Simulação do ATS:** no ranking, um termo igual ao da vaga vale 1 ponto e um sinônimo vale 0,5. Abaixo de 50% das palavras-chave obrigatórias, o currículo é descartado; abaixo de 75%, fica em risco.

> É uma simulação educativa. Cada empresa configura seu ATS de um jeito, e nenhum simulador reproduz um produto específico.

## Como contribuir

A forma mais fácil é **melhorar o dicionário** em [`src/dados/competencias.json`](src/dados/competencias.json):

```json
{ "id": "react", "nome": "React", "categoria": "Frontend", "sinonimos": ["react", "react.js", "reactjs"] }
```

- Escreva os sinônimos em minúsculas e sem acento.
- Evite termos genéricos que aparecem em qualquer texto, como "organização".
- Rode `npm test` antes de abrir o pull request.

Outras ideias: novas áreas (saúde, direito, engenharia), formatos de data e títulos de seção que o sistema ainda não reconhece.

## Autor

Feito por **Daniel Santos Ciriaco** · [github.com/Daizen-Creator](https://github.com/Daizen-Creator)

## Licença

[MIT](LICENSE). Os Termos de Uso e a Política de Privacidade ficam no rodapé do site e em [`src/componentes/Legal.tsx`](src/componentes/Legal.tsx).
