/** 读取模型。 */
import { listModels } from '../utils/modelCatalog'

export default defineEventHandler(() => listModels())
