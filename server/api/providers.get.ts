import { getStudioState } from '../mock/state'

export default defineEventHandler(() => getStudioState().providers)
