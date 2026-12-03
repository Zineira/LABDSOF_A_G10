/** O subconjunto de JSON Schema que usamos nos pedidos ao modelo. */
export type JsonSchema = {
  type: 'object';
  properties: Record<string, { type: 'string'; enum?: readonly string[] }>;
  required: readonly string[];
};

/**
 * O Ollama recebe o esquema, mas um modelo pequeno pode não o cumprir. A
 * resposta só é usada se cumprir: campos obrigatórios, tipos e valores
 * permitidos, e nada a mais (US-15).
 */
export function matchesSchema(value: unknown, schema: JsonSchema): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !(key in schema.properties))) {
    return false;
  }
  if (schema.required.some((key) => !(key in record))) {
    return false;
  }
  return Object.entries(record).every(([key, field]) => {
    const rule = schema.properties[key];
    return (
      typeof field === rule.type &&
      (!rule.enum || rule.enum.includes(field as string))
    );
  });
}
