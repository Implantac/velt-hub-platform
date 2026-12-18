# Dependências: pendências de segurança da rodada 28

> **Registro histórico da rodada 28.** Os resultados e pendências abaixo eram reais naquele encerramento e foram preservados. A manutenção autorizada posterior, os locks harmonizados e a nova auditoria estão em [Publicação29](./PUBLICACAO_RODADA_29.md). Não use esta tabela histórica como auditoria atual.

## Resultado observado, não um aceite

A consulta ao registro público com o lockfile preservado retornou:

| Recorte                 | Moderados | Altos | Críticos | Total | Exit code |
| ----------------------- | --------: | ----: | -------: | ----: | --------: |
| Todas as dependências   |         7 |     1 |        1 |     9 |         1 |
| Produção (`--omit=dev`) |         0 |     1 |        0 |     1 |         1 |

A rodada 26 havia registrado sete moderados de desenvolvimento e zero no recorte de produção. **Aquele resultado histórico não deve ser reapresentado como auditoria atual.** O conjunto de advisories retornado mudou, embora o lockfile desta rodada não tenha mudado.

Lock SHA256 mantido:

```text
82539eb958951d9aed7233a40ac81b3a86091b5cb72ae874dcbe0d7cfa8e264a
```

Os testes funcionais, tipos, lint e build não tornam essa auditoria aprovada. `allDependenciesAuditPassed` e `productionDependenciesAuditPassed` permanecem **false**. Não houve waiver, override novo, mudança de threshold/CI, `npm audit fix`, fork, atualização de lockfile ou aceite de risco.

## Investigação somente leitura

### `ws` 8.22.0 — alto no recorte de produção

O relatório do npm aponta [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr), sobre exaustão de memória por respostas Pong automáticas a Ping de um peer malicioso. O advisory consultado informa correção na linha 8 em **8.23.0**.

`npm explain ws` mostrou a dependência direta `^8.22.0` e um consumidor `@tanstack/devtools-event-bus` com `^8.18.3`. A candidata 8.23.0 existe no registro e satisfaz a declaração direta atual. Isso é evidência de uma candidata upstream, **não** de compatibilidade integral testada ou de correção adotada.

Há ainda um fallback dinâmico para `ws` no middleware de autenticação para runtimes sem WebSocket nativo. Em Node 22, o helper tenta usar o transporte nativo antes desse fallback. A ausência de imports estáticos em outros arquivos não prova ausência de alcance em todos os consumidores, runtimes ou deployments. Não foi demonstrado um ataque no sistema publicado e não foi executado PoC de exaustão de memória.

Não alteramos globalmente `autoPong`, o transporte ou timeouts como um suposto conserto: esses ajustes exigem avaliação do consumidor e podem mudar o funcionamento de conexões legítimas.

### `cross-spawn` 7.0.6 — crítico no conjunto de desenvolvimento

`npm explain cross-spawn` mostrou o pacote como dependência de desenvolvimento, consumido pelo ESLint (`^7.0.6`). O relatório inclui:

- [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m): command injection em Windows ao executar batch files com argumentos não confiáveis.
- [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh): argument injection em Windows.

O advisory principal informa correção em **7.1.0** na linha 7; essa versão existe no registro e satisfaz a declaração do consumidor. Os pré-requisitos são específicos de Windows/cmd/batch e entradas controladas por um atacante. O sandbox local Linux não reproduz essa condição, mas isso não elimina o alerta para desenvolvedores ou runners Windows. Não foi executado código de exploração.

### Sete moderados da cadeia de lint

A cadeia de `typescript-eslint`/`minimatch` permanece sinalizada. Além do advisory de amplificação de globparts já investigado em rodadas anteriores, a consulta atual inclui um alerta relativo a `minimatch.escape()`. Recomendações históricas de versão mínima não devem ser tomadas como suficientes para o conjunto atual sem nova análise.

Não foi introduzido override de major, fork, silenciamento ou mudança no pipeline. Uma atualização coordenada upstream do tooling continua exigindo validação própria.

## Próxima intervenção recomendada

Antes de publicar novas melhorias, preparar uma alteração **autorizada e restrita de dependências**, começando por `ws` e `cross-spawn`, e analisar a cadeia de lint. O plano deve:

1. Revalidar advisories e versões upstream no momento da execução.
2. Atualizar somente os pacotes/caminhos pretendidos, sem `--force`, waiver ou broad audit fix.
3. Inspecionar o diff completo do lockfile e a árvore efetiva, inclusive deduplicação e dependências transitivas.
4. Reexecutar instalação limpa, tipos, lint, suíte completa, build e regressões relevantes; conferir os consumidores de WebSocket e ambientes Windows conforme aplicável.
5. Executar novamente os dois recortes de auditoria e declarar qualquer pendência restante.
6. Solicitar publicação separadamente, sem presumir que autorização para desenvolvimento local seja autorização para deploy ou mudanças de segurança em produção.

A leitura de metadados e o fato de uma candidata satisfazer SemVer **não** constituem adoção, validação de produção, prova de alcance/exploração ou aceite de risco.
