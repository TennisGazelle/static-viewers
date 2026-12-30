export type RuleContext = {
  on: number
  off: number
  self: number
  north: number
  south: number
  charged: number
  empty: boolean
  single: boolean
  opposite: boolean
  same: boolean
  moves_charge: boolean
  annihilates: boolean
}
type Predicate = (ctx: RuleContext) => boolean
export type Case = 'empty' | 'single' | 'opposite' | 'same'
export type Action = 'keep' | 'flip' | 'move' | 'annihilate'
export type Actions = Record<Case, Action>
export const DEFAULT_ACTIONS: Actions = {
  empty: 'keep',
  single: 'move',
  opposite: 'annihilate',
  same: 'keep',
}
export function ruleFromActions(actions: Actions): string {
  const terms = (['empty', 'single', 'opposite', 'same'] as const).flatMap((key) => {
    const action = actions[key]
    if (action === 'keep') return []
    const condition =
      action === 'move' ? ' and moves_charge' : action === 'annihilate' ? ' and annihilates' : ''
    return [`(${key}${condition})`]
  })
  return `when ${terms.length ? terms.join(' or ') : 'false'}`
}
export const DEFAULT_RULE = ruleFromActions(DEFAULT_ACTIONS)
const fields = ['on', 'off', 'self', 'north', 'south', 'charged'] as const
const flags = ['empty', 'single', 'opposite', 'same', 'moves_charge', 'annihilates'] as const

// Parse the small rule language without executing JavaScript.
export function compileRule(input: string): Predicate {
  if (input.length > 512) throw new Error('Rule must be 512 characters or less.')
  const tokens: string[] = []
  const re = /\s*(>=|<=|==|!=|>|<|\(|\)|[a-z_]+|\d+)/gy
  let pos = 0
  while (pos < input.length) {
    if (!input.slice(pos).trim()) break
    re.lastIndex = pos
    const match = re.exec(input.toLowerCase())
    if (!match) throw new Error(`Unexpected character at position ${pos + 1}.`)
    tokens.push(match[1])
    pos = re.lastIndex
  }
  let i = 0
  if (tokens[i] === 'when') i++
  function atom(): Predicate {
    if (tokens[i] === '(') {
      i++
      const result = or()
      if (tokens[i++] !== ')') throw new Error('Missing closing parenthesis.')
      return result
    }
    const field = tokens[i++]
    if (field === 'true' || field === 'false') return () => field === 'true'
    if (flags.includes(field as (typeof flags)[number]))
      return (ctx) => ctx[field as (typeof flags)[number]]
    if (
      (field === 'north' || field === 'south') &&
      !['==', '!=', '>', '<', '>=', '<='].includes(tokens[i] ?? '')
    )
      return () => field === 'north'
    if (!fields.includes(field as (typeof fields)[number]))
      throw new Error(`Unknown condition: ${field ?? 'end of rule'}.`)
    const op = tokens[i++]
    if (!['==', '!=', '>', '<', '>=', '<='].includes(op ?? ''))
      throw new Error('Expected a comparison such as == or >=.')
    const raw = tokens[i++]
    if (!raw || !/^(\d+|true|false|north|south)$/.test(raw))
      throw new Error('Expected a number, true, false, north, or south.')
    const n =
      raw === 'true' || raw === 'north' ? 1 : raw === 'false' || raw === 'south' ? 0 : Number(raw)
    return (ctx) => {
      const value = ctx[field as (typeof fields)[number]]
      switch (op) {
        case '==':
          return value === n
        case '!=':
          return value !== n
        case '>':
          return value > n
        case '<':
          return value < n
        case '>=':
          return value >= n
        default:
          return value <= n
      }
    }
  }
  function unary(): Predicate {
    if (tokens[i] === 'not') {
      i++
      const child = unary()
      return (ctx) => !child(ctx)
    }
    return atom()
  }
  function and(): Predicate {
    let left = unary()
    while (tokens[i] === 'and') {
      i++
      const a = left,
        b = unary()
      left = (ctx) => a(ctx) && b(ctx)
    }
    return left
  }
  function or(): Predicate {
    let left = and()
    while (tokens[i] === 'or') {
      i++
      const a = left,
        b = and()
      left = (ctx) => a(ctx) || b(ctx)
    }
    return left
  }
  const result = or()
  if (i !== tokens.length) throw new Error(`Unexpected token: ${tokens[i]}.`)
  return result
}
