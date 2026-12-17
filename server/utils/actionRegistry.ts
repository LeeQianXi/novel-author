import { actionService } from './actionService'
import { registerGoalActions } from './serviceActions/goalActions.ts'
import { registerSchedulingActions } from './serviceActions/schedulingActions.ts'
import { registerWorkflowActions } from './serviceActions/workflowActions.ts'
import { registerReferenceActions } from './serviceActions/referenceActions.ts'

registerSchedulingActions()
registerGoalActions()
registerWorkflowActions()
registerReferenceActions()

export function getActionService() {
  return actionService
}
