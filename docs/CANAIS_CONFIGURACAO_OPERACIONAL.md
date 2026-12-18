# Canais: configuração operacional e autorização oficial

## Escopo desta melhoria

A tela distingue três coisas: um **cadastro de perfil**, a **configuração local da integração** e uma **conta autorizada no provedor**. Nenhuma delas deve ser usada como substituta da seguinte.

- Um handle digitado não prova identidade, titularidade ou consentimento.
- Configuração detectada não significa credencial válida, API habilitada, aplicativo aprovado, token utilizável ou conta conectada.
- Parâmetros `oauth_connected` na URL são apenas avisos de retorno, não recibos de persistência. A tela passa a apresentar um aviso neutro e reler a lista salva.
- Nenhum fluxo novo simula login, Google, publicação ou status de um canal no produto.

## Consulta administrativa sem segredos

`getOAuthConfiguration` é um Server Function GET com o middleware de autenticação existente e verificação de papel **owner/admin no workspace solicitado**. O input estrito aceita somente `workspaceId`; o ator vem da autenticação, não do cliente.

A resposta contém `actorId`, `workspaceId` e exatamente seis provedores canônicos. Cada linha informa plataforma, `configured`/`incomplete`, nomes permitidos de variáveis ausentes/inválidas e callback público. **Não contém valores de credenciais, tokens, cookies ou estados assinados.** O diagnóstico não usa service role para assumir a identidade de um administrador, não chama APIs externas e não cria autorizações, eventos ou canais.

O cliente valida o contrato completo, a identidade do ator, o workspace, a unicidade dos provedores e a coerência de cada linha. Respostas incompletas, com campos extras, de outra conta ou de outro workspace não habilitam ações. A query é separada por usuário e workspace, não é enviada para papéis sem gestão e não reutiliza configuração antiga durante uma consulta ou depois de um erro.

### Requisitos locais inspecionados

| Integração                | Variáveis específicas                          |
| ------------------------- | ---------------------------------------------- |
| Instagram e Facebook      | `META_APP_ID`, `META_APP_SECRET`               |
| YouTube e Google Business | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`     |
| LinkedIn                  | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` |
| TikTok                    | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`    |

Também são verificados a presença de `SUPABASE_SERVICE_ROLE_KEY`, o formato Base64 padrão de 32 bytes de `OAUTH_TOKEN_ENC_KEY` e um callback resolvível a partir de `APP_ORIGIN`. Em produção, o origin explícito deve ser HTTPS, sem usuário/senha, caminho, query ou fragmento. Somente em desenvolvimento há fallback para o origin da URL da requisição; cabeçalhos `x-forwarded-*` não são usados como fonte confiável.

IDs e segredos de provedores recebem apenas checagens de presença e espaços acidentais; não há validação remota. A presença da chave de serviço também não prova que ela seja válida. As limitações aparecem no texto da interface.

**Não gere outra chave de criptografia para corrigir uma pendência de configuração.** Credenciais existentes e estados dependem da chave atual. Rotação é uma operação distinta que exige planejamento e autorização; esta melhoria não rotaciona nem lê valores pela infraestrutura.

## Início de OAuth: defesa também no servidor

`startOAuthConnect` mantém autenticação, autorização por workspace, validação de marca, reconexão presa ao ID externo existente, state assinado, registro de tentativa no banco e cookie HttpOnly. Acrescenta uma checagem independente da configuração atual **antes de assinar state, montar o auth URL, registrar tentativa ou definir cookie**. Assim, faltar o client secret deixa de ser descoberto apenas depois do consentimento do usuário.

O resolvedor do callback é compartilhado entre diagnóstico e início real. Aliases antigos (`youtube` e `meta`) continuam aceitos no servidor; a UI usa os nomes canônicos e YouTube segue usando `google`.

Uma consulta administrativa de configuração **não** autoriza a operação seguinte. O POST verifica novamente os requisitos e a associação do usuário ao workspace. Mudanças posteriores no ambiente ou no provedor ainda podem fazer o callback falhar; configuração não é uma garantia transacional.

## Revisão antes do redirecionamento

O botão Conectar/Reconectar abre uma revisão local, sem iniciar OAuth automaticamente. O usuário lê as permissões, reconhece que deve conferir a identidade e só então pode continuar no site oficial. A revisão **não substitui** a tela de consentimento do provedor.

- YouTube informa explicitamente os escopos `youtube.readonly` **e** `youtube.upload`.
- Um cadastro manual sem ID externo não é enviado como alvo de reconexão. O aviso explica que o provedor poderá criar um registro separado e que não haverá mesclagem por nome.
- Uma reconexão existente mostra o ID externo ao qual continua restrita.
- Conectar não envia conteúdo por esse fluxo, mas reconectar pode permitir o processamento de agendamentos já existentes. Confira a fila antes de reconectar em produção.
- Cancelar, Escape e fechar não disparam o POST; a confirmação é reiniciada ao abrir novamente. O foco retorna ao controle que abriu a revisão.
- A confirmação possui uma trava síncrona contra clique duplo, sem retry automático do POST.
- Respostas sem auth URL válido ou apontando para outro host/path não redirecionam. Troca de conta/workspace, perda de acesso, refetch ou falha de configuração impedem o uso de uma intenção antiga. Uma resposta tardia não continua o fluxo da conta anterior.

A checagem de host do cliente é defesa adicional e não substitui state/cookie, validação de papéis ou as regras do callback no servidor.

## Identidade e cadastro manual

Os cards exibem o ID externo quando ele existe. Um registro sem identidade externa não recebe o badge verde de Conectado, mesmo que um estado inconsistente diga `connected`. Excluir e desconectar continuam independentes da configuração necessária para uma nova autorização.

O formulário manual passa a oferecer somente as cinco plataformas aceitas pelo contrato existente de `createChannel`. Google Business exige autorização e seleção de unidade no fluxo próprio; não era aceito pelo servidor como cadastro manual e não é mais oferecido como se fosse.

A região de canais cadastrados é nomeada e alcançável pelo teclado, inclusive quando todos os botões de gestão estão desabilitados para leitores. Layout e revisão foram testados em 320 px e 1280 px em português e inglês. Zero violações em um conjunto de testes automatizados não equivale a conformidade WCAG completa.

## Preparação para o YouTube real

Para o ambiente oficial inspecionado na rodada 27, a UI usa:

```text
https://velt-hub-platform.vercel.app/api/public/oauth/callback/google
```

Esse endereço só deve ser usado se `APP_ORIGIN` do ambiente pretendido continuar correspondente. Cadastre o cliente Google e seus valores diretamente nos painéis protegidos apropriados. Não envie client secret, senha, token ou cookie pelo chat; não configure essas credenciais como variáveis públicas `VITE_*`.

A rodada 28 não criou cliente Google, não configurou ambiente remoto, não fez redeploy, não abriu uma sessão real de administrador, não recebeu consentimento do canal e não alterou `@Titan_Loterias`. A última inspeção da rodada 27 encontrou um registro desconectado, sem ID externo e sem credencial; isso não foi reconsultado nesta rodada.

Para homologar, ainda é necessário um login administrativo legítimo, consentimento oficial de quem administra o canal, confirmação do ID retornado, persistência, releitura e revisão segura da fila. Um eventual cadastro manual remanescente não deve ser apagado ou mesclado automaticamente. Não marque status conectado por SQL para aparentar sucesso.

## Publicação e validação

Esta evolução é local sobre o pacote completo da rodada 26, que inclui o Digital Twin. Não há mudança em dependências, lockfile, migrations, políticas, CI, provedores ou implementação do callback. Publicação e mudanças de ambiente requerem escopo e autorização próprios.

As evidências de navegador desta entrega exercitam a aplicação compilada com fixtures externas de Auth/RPC e saída de rede bloqueada. São regressões locais de UI/transporte e **não** prova de uma integração externa, login administrativo ou autorização Google reais. Consulte o relatório da entrega e `SEGURANCA_DEPENDENCIAS_RODADA_28.md` antes de planejar publicação.
