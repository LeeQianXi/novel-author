/** 读取模型供应方。 */
import { listProviders } from '../utils/modelCatalog'

export default defineEventHandler(() => listProviders())
