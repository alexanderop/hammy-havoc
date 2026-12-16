import { defineRule, eslintCompatPlugin } from '@oxlint/plugins'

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

export default eslintCompatPlugin({
  meta: { name: 'hammy' },
  rules: {
    'require-suppression-reason': requireSuppressionReason,
    'no-low-value-comments': noLowValueComments,
  },
})
