# IA DEV Shield MCP

**Your Node.js release report, explained in Claude or ChatGPT.** Turn 12 checks into an ordered fix list, in English or Spanish. Free, read-only and available without an API key.

[Open the dashboard demo](https://shield.iadevinvestiments.com/dashboard#example=FPRPRPPPPPRP) · [Download ZIP](https://github.com/oscarAi2025/iadev-shield-mcp/archive/refs/heads/main.zip) · [Get Shield CLI](https://github.com/oscarAi2025/iadev-shield-cli) · [Privacy](#privacy)

## Connect in a minute

In a client that supports remote MCP, add this Streamable HTTP URL with authentication set to **None**. Availability depends on your client and workspace permissions.

```text
https://shield.iadevinvestiments.com/mcp
```

> Use review_shield_report with example=true and language=en. Explain the first failed check and give me the dashboard link.

For Claude Code you can also run

```sh
claude mcp add --transport http ia-dev-shield https://shield.iadevinvestiments.com/mcp
```

## Bring a real report

Download this repo and [Shield CLI 1.1.1](https://github.com/oscarAi2025/iadev-shield-cli). From this repo, with Node.js 22+ and the two repos side by side, replace ../my-app with your project folder.

```sh
node ../iadev-shield-cli/shield.mjs ../my-app --json --report-only | node server.mjs --states
```

Paste **only the twelve letters** into your assistant. P means pass, R means review and F means fail. The server prioritizes failures, then checks needing review. Open the dashboard link to see all 12 results. The link encodes the summary in the URL fragment. Anyone with the link can see those states. This does not save to a Shield account.

## En español

**¿Qué arreglo antes de publicar mi app?** Conecta la URL anterior sin autenticación, ejecuta el comando con tu proyecto y sustituye las doce letras de este ejemplo por tu resultado.

> Usa review_shield_report con states=FPRPRPPPPPRP y language=es. Dime qué revisar primero, por qué y abre el enlace del panel.

El CLI comprueba señales de configuración en la raíz del proyecto. El conector interpreta el resultado y propone pasos. Un informe en verde no certifica la seguridad de la aplicación.

## Local mode and tests

Configure a stdio client with command `node` and argument `/absolute/path/to/server.mjs`. No dependencies. Local mode also accepts the CLI JSON as `report`. To review entirely offline, replace `--states` above with `--review-stdin es`. Run the test suite with `node --test test.mjs`.

The remote tool accepts either `states` or `example: true`, plus optional `language` (es or en). Empty input returns a labeled example. In order, the checks cover environment files, node_modules, lockfiles, tests, CI, documentation, package manager, lockfile alignment, Node version, dependency sources, registry credentials and secret hygiene.

## Support

A 405 when opening /mcp in a browser is expected. Use an MCP client with POST support. For invalid states, regenerate the code with CLI 1.1.1 and check for extra spaces. For help, [open an issue](https://github.com/oscarAi2025/iadev-shield-mcp/issues) or email soporte@iadevinvestiments.com. Never post credentials or private reports.

## Privacy

The remote tool accepts check states and language or an example request. It computes the response in memory without a database, persistent application logs or outbound calls. The hosting provider may process technical metadata such as IP addresses and request times. Your assistant and the separate web dashboard have their own data handling. Do not send source code, paths, credentials or personal data. For privacy requests contact soporte@iadevinvestiments.com.

## Terms

Free to run locally and use with your own projects. Use the results as configuration guidance. Verify changes before deployment. No guarantee of security, uptime or fitness for a particular purpose.

[Explore IA DEV Shield](https://shield.iadevinvestiments.com/) · [Formación en ciberseguridad e IA](https://www.iadevinvestiments.com/master-ciberseguridad-inteligencia-artificial/)

If this helped with a release, please star the repository.
