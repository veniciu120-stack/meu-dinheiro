# Meu dinheiro

App web instalável (PWA) de controle financeiro pessoal. Funciona no celular como um app, abre sem internet e guarda os dados **só no aparelho de cada pessoa** (nada vai para servidor nenhum).

## O que tem

- **Hoje:** quanto ainda dá para gastar no mês, saldo previsto na conta, lembretes, meta de guardar, limites do dia a dia, caixa do mês semana a semana, próximos pagamentos e últimos gastos.
- **Cartões:** próxima fatura de cada cartão (sua parte e a de outras pessoas), comparação com o mês anterior e conferência da fatura compra a compra.
- **Lançamentos:** lançar, editar e excluir; repetir por vários meses (fixos e parcelas); filtros por mês, forma de pagamento e busca.
- **Análise:** limites por categoria, para onde vai o dinheiro (mês e ano), como fecha o ano e quem te deve.
- **Ajustes:** saldo inicial, meta, cartões (dia de fechamento e vencimento), limites, categorias, pessoas, backup e importação de CSV.

## Publicar de graça no GitHub Pages (uma vez só)

1. Entre em github.com e crie um repositório novo, **público**, por exemplo `meu-dinheiro`.
2. Na página do repositório, toque em **Add file → Upload files** e arraste todos os arquivos desta pasta (incluindo a pasta `icons`). Confirme em **Commit changes**.
3. Vá em **Settings → Pages**. Em **Branch**, escolha `main` e a pasta `/ (root)` e salve.
4. Em um ou dois minutos o link aparece no topo dessa página, no formato `https://SEU-USUARIO.github.io/meu-dinheiro/`.

Para atualizar o app depois, basta subir os arquivos novos no mesmo repositório. O link continua o mesmo e o celular pega a versão nova na próxima vez que abrir o app com internet. Os dados de quem usa não são apagados.

## Instalar no celular

- **Android (Chrome):** abra o link, toque no menu ⋮ e em **Instalar app** (ou **Adicionar à tela inicial**). Também dá para usar o botão "Instalar agora" na aba Ajustes.
- **iPhone (Safari):** abra o link no Safari, toque em **Compartilhar** (quadrado com seta) e em **Adicionar à Tela de Início**.

## Trazer os dados da planilha

No Google Planilhas, abra a aba **Lançamentos** e use **Arquivo → Fazer download → Valores separados por vírgula (.csv)**. No app, vá em **Ajustes → Importar CSV de lançamentos** e escolha o arquivo. O app lê as colunas Data, Descrição, Valor, Categoria, Tipo, Forma, De quem, Situação, Vencimento, Obs e Conferido. Formas de pagamento que têm vencimento diferente da data viram cartões; confira o dia de fechamento de cada um em Ajustes.

## Cuidados com os dados

- Os dados ficam no navegador daquele aparelho. Se apagar os dados do navegador, desinstalar o app ou trocar de celular, eles somem. Use **Ajustes → Baixar backup** de vez em quando e guarde o arquivo (Drive, e-mail para você mesmo). Para voltar, use **Restaurar backup**.
- No iPhone, use sempre o app instalado na tela de início: os dados do app instalado ficam separados dos do Safari.
- Cada pessoa que abre o mesmo link tem os próprios dados, sem ver os de ninguém.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | As telas do app |
| `style.css` | Visual (claro e escuro, segue o celular) |
| `app.js` | Cálculos, lançamentos, backup e importação |
| `sw.js` | Faz o app abrir sem internet e buscar atualizações |
| `manifest.webmanifest` | Nome, ícone e cor do app instalado |
| `icons/` | Ícones |
| `.nojekyll` | Diz ao GitHub Pages para publicar os arquivos como estão |
