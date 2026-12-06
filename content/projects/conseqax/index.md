---
title: ConseqaX
published: August 2026
category: PyPI Package
summary: An open-source Python library that verifies the real-world effect of an AI agent's tool calls instead of trusting what the tool returned or what the agent reported.
liveUrl: https://consequa-x.onrender.com/docs.html
codeUrl: https://github.com/Devrajsinh-Jhala/consequa-x
packageName: consequa-x
packageRegistry: PyPI
installCommand: pip install consequa-x
tagline: Checks what an AI agent's tool calls actually changed.
blurb: Verifies the real-world effect of an agent's tool calls instead of trusting what the tool returned or what the agent reported. Works with the OpenAI Agents SDK, LangChain, the Claude Agent SDK and MCP, and the core needs no model or API key.
order: 1
tech:
  - Python
  - OpenAI Agents SDK
  - LangChain
  - Claude Agent SDK
  - MCP
features:
  - Independent read-only readback
  - Tool result, agent report, readback and actor kept apart
  - Answers unknown when evidence is missing or stale
  - Core runs without a model or API key
  - Works with OpenAI Agents SDK, LangChain, Claude Agent SDK and MCP
---

## About

ConseqaX is an open-source Python library that verifies the real-world effect of an AI agent's tool calls. Instead of trusting what the tool returned or what the agent reported, it checks what actually changed.

## Quick start

```bash
pip install consequa-x
```

## Why it exists

A tool's return value and an agent's report can both be wrong about what happened. If a refund tool times out and the agent says the refund failed, but the refund actually went through, a retry would refund the customer twice.

## What it keeps apart

ConseqaX keeps four things separate:

- What the tool returned
- What the agent reported
- What an independent, read-only readback shows
- Who produced the effect

When evidence is missing or stale, the answer stays "unknown" instead of a guess.

## Works with

- OpenAI Agents SDK
- LangChain
- Claude Agent SDK
- MCP

The core needs no model or API key.
