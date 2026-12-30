<div align="center">
  <img src="https://prismatic.io/favicon-48x48.png" alt="Prismatic" />
  <h1>@prismatic-io/prism</h1>
</div>

Prism is the command-line tool for [Prismatic](https://prismatic.io/docs/), an embedded integration platform. Use it to build, deploy, and support integrations and connectors from your terminal or a CI/CD pipeline.

## Install

Prism requires [Node.js](https://nodejs.org/) 22.x (22.22.2 or later), 24.x (24.15.0 or later), or 26 or newer. It runs on macOS, Linux, Windows, and [WSL](https://learn.microsoft.com/en-us/windows/wsl/).

```bash
npm install --global @prismatic-io/prism
```

In CI/CD, [pin a major version](https://prismatic.io/docs/cli/#installing-the-cli-tool) and [authenticate with a refresh token](https://prismatic.io/docs/cli/bash-scripting/#headless-prism-usage-for-cicd-pipelines).

## Quick start

Log in through your browser, then confirm which account and endpoint you are using:

```bash
prism login
prism me
```

If your tenant is outside the US commercial region, set `PRISMATIC_URL` to [your region's URL](https://prismatic.io/docs/configure-prismatic/deployment-regions/) when you log in.

Common commands:

| Command                                  | What it does                                                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `prism integrations init my-integration` | Scaffold a [code-native integration](https://prismatic.io/docs/get-started/build-integrations/first-integration-code-native/)         |
| `prism integrations import --open`       | Import the integration in the current directory and open it in Prismatic (run `npm run build` first)                                  |
| `prism components init my-connector`     | Scaffold a [custom connector](https://prismatic.io/docs/custom-connectors/initializing/), optionally from an OpenAPI or WSDL file     |
| `prism components publish`               | [Publish the connector](https://prismatic.io/docs/custom-connectors/publishing/) in the current directory (run `npm run build` first) |
| `prism integrations list`                | List your integrations                                                                                                                |

Run `prism --help` to list every topic, or add `--help` to any command to see its flags. Commands also accept colons in place of spaces, as in `prism integrations:list`.

## Profiles

Profiles keep you logged in to several regions or tenants at once. For example, you can log in to a profile named `eu`, use it for one command, and then make it your default:

```bash
PRISMATIC_URL=https://app.eu-west-1.prismatic.io prism login --profile eu
prism integrations list --profile eu
prism profiles use eu
```

`prism login`, `prism logout`, and `prism login switch` act on the selected profile. If you have a configuration file from an earlier version of Prism, Prism keeps using it and converts it to the profile format the next time it updates the file.

See [authentication profiles](https://prismatic.io/docs/cli/#authentication-profiles) for how Prism chooses between profiles and environment variables.

## Documentation

- [Prism overview](https://prismatic.io/docs/cli/)
- [Command reference](https://prismatic.io/docs/cli/prism/)
- [Bash scripting and CI/CD](https://prismatic.io/docs/cli/bash-scripting/)
- [Troubleshooting and FAQ](https://prismatic.io/docs/cli/troubleshooting-and-faq/)

## Related

- [Agent skills](https://github.com/prismatic-io/agent-skills): skills that help AI coding assistants use Prism and build on Prismatic. Install them with `npx skills add prismatic-io/agent-skills`.
- [Spectral](https://github.com/prismatic-io/spectral): the TypeScript SDK for building connectors and code-native integrations.
- [Examples](https://github.com/prismatic-io/examples): example connectors, integrations, and scripts.
- [Component publisher](https://github.com/prismatic-io/component-publisher) and [integration publisher](https://github.com/prismatic-io/integration-publisher): GitHub Actions for publishing from CI/CD.

## License

This repository is [MIT licensed](https://github.com/prismatic-io/prism/blob/main/LICENSE).
