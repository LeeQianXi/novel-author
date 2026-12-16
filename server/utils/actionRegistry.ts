import { actionService } from './actionService'
import { registerNovelReadActions } from './novelReadActions'
import { registerNovelSearchActions } from './novelSearchActions'
import { registerSchedulingActions } from './schedulingActions'

registerSchedulingActions()
registerNovelReadActions()
registerNovelSearchActions()

export function getActionService() {
  return actionService
}
