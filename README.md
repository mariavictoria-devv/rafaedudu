# Lista de presentes + painel dos noivos

Dois sites ligados ao mesmo banco de dados (Supabase):

- **Site da lista** (`/`): vai para os convidados. Mostra o evento, os presentes e as vaquinhas, gera o Pix e recebe as confirmações de presença. Não precisa de login.
- **Site do casamento** (raiz): os noivos entram com e-mail e senha e organizam tudo (convidados, mesas, madrinhas, orçamento, fornecedores, cronograma…). Fica salvo na conta, na tabela `planejamentos`. A aba **presentes** é onde cadastram presentes, veem quem deu o quê, confirmam os Pix, veem as presenças, pegam o link da lista e mudam a aparência. O endereço antigo `/painel/` só redireciona pra cá (os e-mails de confirmação voltam por ele).

O Pix vai direto para a chave dos noivos. Não tem nenhum intermediário e nenhuma taxa. Como o site não tem acesso ao banco, cada Pix fica **pendente** até os noivos clicarem em “recebi o pix”.

## Endereços (depois de ligar o GitHub Pages)

- Painel: `https://mariavictoria-devv.github.io/rafaedudu/painel/`
- Site do casamento (planejamento + aba “presentes” com o painel dentro): `https://mariavictoria-devv.github.io/rafaedudu/`
- Lista pros convidados: `https://mariavictoria-devv.github.io/rafaedudu/lista/?l=ENDERECO-DA-LISTA`. O link certo aparece no painel, em “evento e lista”. Links antigos (`/rafaedudu/?l=...`) continuam funcionando.

## Como colocar no ar (uma vez só)

1. **Banco de dados**: no Supabase, abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
2. **Login**: no Supabase, vá em **Authentication → URL Configuration**:
   - em **Site URL**, coloque `https://mariavictoria-devv.github.io/rafaedudu/painel/`;
   - em **Redirect URLs**, adicione esse mesmo endereço.
3. **Publicar o site**: no GitHub, abra o repositório e vá em **Settings → Pages**. Em **Source**, escolha **Deploy from a branch**, depois **main** e **/(root)**, e clique em **Save**. Em 1 ou 2 minutos o site fica no ar.
4. **Puxar dados de links (Shopee etc.)**: no Supabase, vá em **Edge Functions → Deploy a new function → Via editor**. Dê o nome `link-preview`, apague o código de exemplo, cole o conteúdo de `supabase/functions/link-preview/index.ts` e clique em **Deploy**.
5. Abra o painel, clique em **criar conta**, confirme pelo e-mail e entre.

## Atualização: aparência (cores e fontes)

Se o banco já estava no ar antes dessa versão, rode de novo o `supabase/schema.sql` no **SQL Editor** (ou só o arquivo `supabase/migrations/20261204160000_tema_da_lista.sql`). Ele cria o campo `tema` e faz a lista pública mandar as cores pros convidados. Sem isso, o botão salvar da aba **aparência** avisa que falta atualizar o banco.

## Arquivos

- `index.html`: site do casamento (login, planejamento e aba presentes)
- `assets/presentes.js`, `assets/presentes.css`: aba presentes
- `lista/index.html`, `assets/lista.*`: site dos convidados
- `painel/index.html`: endereço antigo, redireciona pro site
- `assets/pix.js`: gera o Pix copia e cola e o QR code
- `assets/config.js`: endereço e chave pública do Supabase
- `assets/tema.js`: paletas, fontes e cálculo dos tons da aparência
- `supabase/schema.sql`: tabelas e regras de segurança
- `supabase/functions/link-preview`: função que lê links de lojas
