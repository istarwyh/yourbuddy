# Plugin Marketplace

English | [中文](marketplace.zh.md)

Application snapshot version: `0.5.10`. Source: [Scorp1o117/dsh-plugin-marketplace](https://github.com/Scorp1o117/dsh-plugin-marketplace).

## Problem addressed

Users can discover community plugins from the Plugins page, inspect their README, source, and installation method, and add capabilities when needed.

## Usage

1. Open **Settings → Plugin Marketplace** in YourBuddy Desktop.
2. Refresh the installed plugin list, then use the search field to find and inspect community plugins.

A package exposes an installation confirmation only when one npm package unambiguously links to the selected repository and declares a DSH Bundle patch. Check the resulting status and restart YourBuddy through Application lifecycle. The AI explanation feature uses the configured default model.

## Entry point after upgrading

After upgrading from 0.5.0, open the installed list and check your optional plugins. YourBuddy Desktop 0.5.1 uses the desktop profile in the [original data folder](../troubleshooting.md). Settings from the separate 0.5.0 profile stay in place. In the Tauri edition, use **Plugins → Included app plugin settings → Plugin marketplace**.

## Reason for default inclusion

The default composition is a starting point. Discovery lets users keep choosing tools while understanding their purpose and source before installation.

## Limits

GitHub topics and stars support discovery rather than security review or compatibility certification. One-click installation additionally requires valid npm DSH Bundle metadata and a repository association; ambiguous metadata leaves it unavailable. Search requires external networking and may be rate-limited. Installed code has the same Host authority as manually installed DSH plugins. Membership in the same Enhancement Suite does not mean that its memory, persona, or vision plugins are also installed by default.
