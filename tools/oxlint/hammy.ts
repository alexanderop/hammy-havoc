import { defineRule, eslintCompatPlugin, type ESTree } from '@oxlint/plugins'

const requireSuppressionReason = defineRule({
  meta: {
    type: 'problem',
    messages: { missing: 'Explain the exception after the rule name with -- reason.' },
  },
  createOnce(context) {
    return {
      Program() {
        for (const directive of context.sourceCode.getDisableDirectives().directives) {
          if (directive.type === 'enable' || directive.justification?.trim()) continue
          context.report({ loc: directive.node.loc, messageId: 'missing' })
        }
      },
    }
  },
})

const noLowValueComments = defineRule({
  meta: {
    type: 'suggestion',
    messages: {
      placeholder: 'Remove the divider or label. Explain the constraint if it is unclear.',
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const label = comment.value.trim()
          if (/^(?:[-=_*]{3,}|(?:arrange|act|assert|given|when|then|step \d+)[:.]?)$/i.test(label))
            context.report({ loc: comment.loc, messageId: 'placeholder' })
        }
      },
    }
  },
})

const namesMap = (node: ESTree.Expression | ESTree.PrivateIdentifier) =>
  node.type === 'MemberExpression' &&
  node.property.type === 'Identifier' &&
  (node.property.name === 'look' || node.property.name === 'theme')
const text = (node: ESTree.Expression | ESTree.PrivateIdentifier) =>
  node.type === 'Literal' && typeof node.value === 'string'
const noMapChecks = defineRule({
  meta: {
    type: 'problem',
    messages: {
      branch:
        'Add a field to MapLook and set it in the look.ts of this map. Shared code stays generic.',
    },
  },
  createOnce(context) {
    return {
      BinaryExpression(node) {
        if (!/^[!=]==?$/.test(node.operator)) return
        const { left, right } = node
        if ((namesMap(left) && text(right)) || (namesMap(right) && text(left)))
          context.report({ node, messageId: 'branch' })
      },
    }
  },
})

export default eslintCompatPlugin({
  meta: { name: 'hammy' },
  rules: {
    'require-suppression-reason': requireSuppressionReason,
    'no-low-value-comments': noLowValueComments,
    'no-map-checks': noMapChecks,
  },
})
