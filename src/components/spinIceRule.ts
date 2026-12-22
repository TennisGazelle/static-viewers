export type RuleContext = { on: number; off: number; self: number; north: number; south: number; charged: number }
type Predicate = (ctx: RuleContext) => boolean
export const DEFAULT_RULE = 'when charged > 0 and (on == 2 or on == 3)'
const fields = ['on', 'off', 'self', 'north', 'south', 'charged'] as const

// Parse a deliberately small expression language, without evaluating JavaScript.
export function compileRule(input: string): Predicate {
 if (input.length > 256) throw new Error('Rule must be 256 characters or less.')
 const tokens: string[] = []
 const re = /\s*(>=|<=|==|!=|>|<|\(|\)|[a-z]+|\d+)/gy
 let pos = 0
 while (pos < input.length) {
  if (!input.slice(pos).trim()) break
  re.lastIndex = pos
  const match = re.exec(input.toLowerCase())
  if (!match) throw new Error(`Unexpected character at position ${pos + 1}.`)
  tokens.push(match[1]); pos = re.lastIndex
 }
 let i = 0
 if (tokens[i] === 'when') i++
 function atom(): Predicate {
  if (tokens[i] === '(') { i++; const result = or(); if (tokens[i++] !== ')') throw new Error('Missing closing parenthesis.'); return result }
  const field = tokens[i++]
  if (!fields.includes(field as typeof fields[number])) throw new Error(`Expected on, off, self, north, south, or charged; got ${field ?? 'end of rule'}.`)
  const op = tokens[i++]
  if (!['==','!=','>','<','>=','<='].includes(op ?? '')) throw new Error('Expected a comparison such as == or >=.')
  const raw = tokens[i++]
  if (!raw || !/^\d+$/.test(raw)) throw new Error('Expected a whole number after the comparison.')
  const n = Number(raw)
  return (ctx) => { const value=ctx[field as keyof RuleContext]; switch(op) { case '==': return value===n; case '!=': return value!==n; case '>': return value>n; case '<': return value<n; case '>=': return value>=n; default: return value<=n } }
 }
 function unary(): Predicate { if(tokens[i]==='not'){i++;const child=unary();return ctx=>!child(ctx)}return atom() }
 function and(): Predicate { let left=unary(); while(tokens[i]==='and'){i++;const a=left,b=unary();left=ctx=>a(ctx)&&b(ctx)}return left }
 function or(): Predicate { let left=and(); while(tokens[i]==='or'){i++;const a=left,b=and();left=ctx=>a(ctx)||b(ctx)}return left }
 const result=or()
 if(i!==tokens.length)throw new Error(`Unexpected token: ${tokens[i]}.`)
 return result
}
