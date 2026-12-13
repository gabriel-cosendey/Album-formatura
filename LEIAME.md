# Álbum da Formatura (PWA)

O app tem duas páginas:

- **index.html** é a página dos convidados, que abre pelo QR Code. A pessoa informa o nome, tira as fotos pela câmera do app (ou escolhe da galeria), marca quais quer mandar e envia.
- **admin.html** é a página das formandas. Ela mostra todas as fotos, tem filtro por pessoa, seleção, visualização em tela cheia, exportação em .zip ou para o Google Drive (com opção de pastas por pessoa), exclusão e o cartão do QR Code pronto para imprimir.

Todo o texto do evento fica no `config.js`: nomes, turma, data e frase do convite.

> Enquanto o Supabase não for configurado, o app funciona em **modo demonstração**. Nesse modo as fotos ficam apenas no navegador do aparelho, o que serve só para testar.

---

## 1. Supabase (guarda as fotos)

1. Crie um projeto em supabase.com (o plano gratuito oferece 1 GB de armazenamento, o que dá para cerca de 1.500 fotos).
2. Abra **SQL Editor**, cole o conteúdo de `supabase.sql` e clique em **Run**. Isso cria a tabela, o bucket privado e as regras de acesso.
3. Em **Authentication → Users → Add user**, crie o login das formandas (e-mail e senha) e marque *Auto confirm*.
4. Em **Authentication → Sign In / Providers**, **desligue "Allow new users to sign up"**. Assim ninguém consegue criar conta para ver as fotos.
5. Em **Project Settings → API**, copie a *Project URL* e a *anon public key* para o `config.js` (`supabaseUrl` e `supabaseAnonKey`).

Regras de segurança: qualquer pessoa pode **enviar** fotos, mas só quem faz login no admin consegue **ver, baixar e excluir**.

## 2. Publicar (precisa de HTTPS)

A câmera do celular só funciona em endereço **https**. Qualquer hospedagem estática serve, por exemplo Cloudflare Pages (gratuita) ou um subdomínio na HostGator com SSL. Basta enviar a pasta inteira.

- Convidados: `https://seudominio/`
- Formandas: `https://seudominio/admin.html`

## 3. Google Drive (opcional)

1. Acesse console.cloud.google.com, crie um projeto e ative a **Google Drive API**.
2. Em **Tela de consentimento OAuth**, escolha o tipo *Externo* e adicione o e-mail das formandas em *Usuários de teste*.
3. Em **Credenciais → Criar credenciais → ID do cliente OAuth**, escolha o tipo *Aplicativo da Web*. Em *Origens JavaScript autorizadas*, coloque o endereço do site (ex.: `https://seudominio`).
4. Copie o ID do cliente para `googleClientId` no `config.js`.

O app pede apenas a permissão `drive.file`, ou seja, ele só mexe nas pastas que ele mesmo cria.

## 4. No dia

No admin, clique em **QR Code → Imprimir** (ou baixe o PNG) e espalhe os cartões pelas mesas.
