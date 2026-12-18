# Integração das rodadas 26 e 28 e manutenção upstream 29

## Escopo

Conjunto completo do VELT para a branch `main` de `Implantac/velt-hub-platform`, incluindo o Digital Twin nativo da rodada 26 e o fluxo operacional de Canais da rodada 28. Não é um laboratório separado ou apenas um recorte do Brain Lab.

A preparação começou sobre a main `649835f500dfa172a3ba3134e190a45e11aa2683`. Os três commits remotos posteriores à integração 25 foram preservados: configuração Lovable 2.28.0, north star do projeto e atualizações do ambiente público/arquivo gerado de armazenamento de auth. Não há restauração da main para o baseline antigo, force-push ou reescrita de commits.

Os avisos “local/não publicado” e auditorias pendentes nas seções históricas de rodadas anteriores descrevem o encerramento daquelas rodadas. A integração é acumulada, não uma ordem para reaplicar seus patches individualmente ou reiniciar o banco. Confirmação de push, checks remotos e publicação Lovable são evidências separadas, verificáveis nos serviços correspondentes.

## Melhorias funcionais incluídas

- Digital Twin pessoal: leitura confiável, edição/revisão/consentimento, base integral/CAS, recibo validado, zero distinto de ausência e listas/metadados preservados; isolamento por conta/workspace e recuperação deliberada de resultados incertos, sem replay automático.
- Canais: diagnóstico administrativo sem valores de segredos, validação independente de configuração no início real, revisão de permissões, identidade externa explícita, cadastro manual não confundido com OAuth e nenhum sucesso derivado somente de um parâmetro na URL.
- Bloqueio por configuração incompleta/falha/atualização; controle de conta/workspace, trava contra clique duplo, validação do endpoint de redirecionamento e descarte de respostas tardias.
- Layout móvel, foco e navegação por teclado revisados em português e inglês.

O usuário deve realizar o login privado e o consentimento oficial no provedor. **Esta integração não vincula @Titan_Loterias nem autoriza publicação de vídeos.** Um cadastro de handle não concede acesso; o canal real e sua persistência ainda precisam ser confirmados pelo fluxo oficial. Acesso à infraestrutura não substitui sessão administrativa do aplicativo.

## Manutenção autorizada de dependências

A main tinha `@lovable.dev/vite-tanstack-config` 2.28.0 no manifesto e 2.26.5 no lock npm. A exigência remota 2.28.0 foi mantida e o lock foi reconciliado, não revertido.

A auditoria inicial desta preparação encontrou 11 pacotes sinalizados no conjunto npm e 3 no recorte de produção. Não se reutilizou como atual o resultado da rodada 28. Foram selecionadas versões upstream dentro das linhas suportadas, mantendo as dependências do framework fixadas e sem usar `audit fix --force`, fork, waiver ou redução do CI:

| Caminho                     | Versão validada no npm                                    |
| --------------------------- | --------------------------------------------------------- |
| Configuração Lovable        | 2.28.0, já exigida pela main                              |
| ws                          | 8.23.3                                                    |
| Vite                        | 7.3.8                                                     |
| typescript-eslint e família | 8.76.0                                                    |
| cross-spawn transitivo      | 7.1.2                                                     |
| semver transitivo           | 6.3.2 / 7.8.6                                             |
| minimatch da cadeia de lint | 11.0.18, exigido pelo próprio parser upstream             |
| i18next                     | 26.5.11, mínimo declarado harmonizado entre gerenciadores |

A nova dependência de minimatch 11 vem do próprio typescript-eslint; não é um override de major introduzido no projeto. Os overrides preexistentes foram preservados. A revisão das entradas alteradas e a árvore instalada foram conferidas.

O lock Bun anterior mantinha uma árvore diferente, com outros alertas. Foi harmonizado por **migração nativa a partir do lock npm validado**, sem apagar um alerta dos relatórios ou alterar os ranges de um pacote transitivo à força. Os dois locks finais contêm o mesmo conjunto de **621 pares únicos de nome real/versão**; aliases npm são comparados por nome real. A instalação Bun com `--frozen-lockfile` foi conferida em um diretório isolado, sem `.env` real. Os scripts de instalação foram pulados somente nessa checagem isolada do lock; o npm ci do projeto executou normalmente.

As auditorias de npm e Bun, completas e de produção, retornaram zero alertas no registro consultado após a harmonização. Isso não é garantia de ausência de vulnerabilidades desconhecidas, homologação operacional ou autorização para enfraquecer os checks futuros. O CI e seu `npm audit --omit=dev --audit-level=moderate` permanecem intactos. O guard de idade mínima de versões em `bunfig.toml` também foi mantido, sem novas exceções.

Os relatórios da rodada 28 permanecem históricos e não foram falsificados como se já tivessem passado naquela ocasião.

## Validação local desta integração

- Node 22.13.0; instalação limpa por npm com manifesto/lock consistentes.
- Typecheck e lint aprovados com o tooling atualizado.
- **4.655 testes aprovados em 147 arquivos**, abrangendo as melhorias acumuladas.
- Build compilado local com preset Vercel aprovado; não é uma solicitação de deploy.
- **91 verificações de navegador**: Canais 46 e Digital Twin 45.
- **76 varreduras Axe**, sem violações detectadas: Canais 31 e Digital Twin 45. Não equivale a certificação WCAG completa.
- Smoke HTTP anônimo GET-only: **32 páginas / 25 assets / zero erros**, sem envio de formulários.

O navegador usa a aplicação compilada, SDK real e fixtures externas de Auth/RPC com saída de rede bloqueada. Não são sessões de administrador reais, consentimentos Google, persistência em contas reais ou homologação de Auth/RLS/provedores. Nenhuma simulação foi acrescentada à implementação do produto.

## Limites de publicação

O pedido autoriza atualizar a main pelo fluxo oficial do GitHub e pode acionar as automações Git já existentes. Não inclui deploy manual separado, mudança de domínio, secrets/env, migrations, policies, dados, permissões, reativação de serviços ou postagem social. As configurações válidas existentes não devem ser apagadas ao consumir este commit.

Push confirmado não prova publicação no Lovable. Os checks GitHub e o deployment Vercel devem ser observados no commit exato, e a sincronização/publicação final do Lovable precisa ser conferida no próprio serviço. Não presuma que o token enviado no chat tenha sido usado: essa credencial exposta não faz parte dos arquivos ou do fluxo de autenticação desta integração.
