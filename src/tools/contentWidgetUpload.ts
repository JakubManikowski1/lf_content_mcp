import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerContentWidgetUpload(server: McpServer) {
  server.registerTool("content_widget_upload", {
    description: "Use only after explicit user approval of this specific HTML attachment. Import one self-contained UTF-8 HTML file (5 MiB) into the private CMS library. Use only a real ChatGPT file reference. Never invent URLs, request pasted URLs or include financial inputs or customer data. No external resources, remote calls, navigation, tracking scripts or publication. Use the returned Markdown block in a draft. Human review is required.",
    inputSchema: z.strictObject({
      file: z.strictObject({
        file_id:z.string().min(1).max(512),download_url:z.string().min(1).max(16384),
        file_name:z.string().max(512).optional(),mime_type:z.string().max(128).optional(),
      }),
      title:z.string().trim().min(1).max(200),
      source_channel:z.enum(["chat_attachment","chatgpt_generation"]),
      ai_origin:z.enum(["generated","not_generated","unknown"]).optional(),
      approved:z.literal(true),
    }),
    _meta: {"openai/fileParams":["file"]},
    annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:true},
  },async input=>{
    try {
      const gateway=new URL(process.env.LF_CONTENT_API_URL||"");
      const token=process.env.LF_CONTENT_API_TOKEN||"";
      if(gateway.protocol!=="http:"||!["127.0.0.1","[::1]"].includes(gateway.hostname)||
        gateway.username||gateway.password||gateway.search||gateway.hash||
        !gateway.pathname.endsWith("/drafts")||!/^[a-f0-9]{64}$/.test(token))throw Error();
      const response=await fetch(new URL("widgets/import",gateway),{
        method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},
        body:JSON.stringify(input),
      });
      if(!response.ok)throw Error();
      const result=z.strictObject({asset_id:z.string().regex(/^[a-z0-9]{15}$/),
        widget_id:z.string().regex(/^[a-z0-9]{15}$/),visibility:z.literal("private"),
        markdown:z.string().max(400)}).parse(await response.json());
      return {content:[{type:"text" as const,text:JSON.stringify(result)}]};
    } catch {
      return {isError:true,content:[{type:"text" as const,text:"Widget import not confirmed. Check the CMS library. Never assume publication."}]};
    }
  });
}
