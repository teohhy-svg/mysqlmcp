# Minimal MySQL MCP Server

A minimal MCP server for MySQL with 3 basic tools:
- `connect`
- `query`
- `disconnect`

## 1) Install

```bash
npm install
```

## 2) Run

```bash
npm start
```

## 3) Example MCP client config

Use this server in your MCP client by pointing to Node:

```json
{
  "mcpServers": {
    "mysql-minimal": {
      "command": "node",
      "args": ["/absolute/path/to/src/index.js"]
    }
  }
}
```

## Tool usage

### connect

```json
{
  "host": "127.0.0.1",
  "port": 3306,
  "user": "root",
  "password": "your_password",
  "database": "your_database",
  "connectionLimit": 5
}
```

### query

Simple query:

```json
{
  "sql": "SELECT * FROM users LIMIT 10"
}
```

Parameterized query:

```json
{
  "sql": "SELECT * FROM users WHERE id = ?",
  "paramsJson": "[1]"
}
```

### disconnect

```json
{}
```
