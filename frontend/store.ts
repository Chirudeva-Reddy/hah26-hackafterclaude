import { createContext, useContext } from 'react'
import type {Account, Config, Detail, Transfer} from './api'

type Workspace = {
  user: Account
  config: Config
  transfers: Transfer[]
  transfer: Detail | null
  base: string
  refresh: () => Promise<void>
}
export const WorkspaceContext = createContext<Workspace | null>(null)
export function useWorkspace() {
  const workspace = useContext(WorkspaceContext)
  if (!workspace) throw new Error('Workspace is unavailable')
  return workspace
}
