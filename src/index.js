import mysql from "mysql2/promise";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const server = new McpServer({
  name: "minimal-mysql-mcp",
  version: "0.1.0",
});

let pool = null;
let currentConfig = null;

server.tool(
  "connect",
  {
    host: z.string().default("127.0.0.1"),
    port: z.number().int().positive().default(3306),
    user: z.string(),
    password: z.string(),
    database: z.string(),
    connectionLimit: z.number().int().positive().max(20).default(5),
  },
  async ({ host, port, user, password, database, connectionLimit }) => {
    try {
      if (pool) {
        await pool.end();
      }

      pool = mysql.createPool({
        host,
        port,
        user,
        password,
        database,
        waitForConnections: true,
        connectionLimit,
        queueLimit: 0,
      });

      // Validate connection immediately.
      await pool.query("SELECT 1");

      currentConfig = { host, port, user, database, connectionLimit };

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: true,
                message: "Connected to MySQL",
                config: currentConfig,
              },
              null,
              2,
            ),
          },
        ],
      };
    } catch (error) {
      pool = null;
      currentConfig = null;
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: false,
                error: error.message,
              },
              null,
              2,
            ),
          },
        ],
        isError: true,
      };
    }
  },
);

server.tool(
  "query",
  {
    sql: z.string().min(1),
    paramsJson: z
      .string()
      .optional()
      .describe("Optional JSON array string for prepared statement params"),
  },
  async ({ sql, paramsJson }) => {
    if (!pool) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: false,
                error: "Not connected. Call connect first.",
              },
              null,
              2,
            ),
          },
        ],
        isError: true,
      };
    }

    let params = [];
    if (paramsJson) {
      try {
        const parsed = JSON.parse(paramsJson);
        if (!Array.isArray(parsed)) {
          throw new Error("paramsJson must be a JSON array");
        }
        params = parsed;
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  ok: false,
                  error: `Invalid paramsJson: ${error.message}`,
                },
                null,
                2,
              ),
            },
          ],
          isError: true,
        };
      }
    }

    try {
      const [rows] = await pool.query(sql, params);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: true,
                rows,
                rowCount: Array.isArray(rows) ? rows.length : undefined,
              },
              null,
              2,
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: false,
                error: error.message,
              },
              null,
              2,
            ),
          },
        ],
        isError: true,
      };
    }
  },
);

server.tool("disconnect", {}, async () => {
  try {
    if (pool) {
      await pool.end();
      pool = null;
      currentConfig = null;
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              ok: true,
              message: "Disconnected",
            },
            null,
            2,
          ),
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              ok: false,
              error: error.message,
            },
            null,
            2,
          ),
        },
      ],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(async (error) => {
  console.error("Fatal error:", error);
  if (pool) {
    await pool.end();
  }
  process.exit(1);
});

process.on("SIGINT", async () => {
  if (pool) {
    await pool.end();
  }
  process.exit(0);
});
