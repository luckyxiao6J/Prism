import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AuthStore } from './auth-service'
import type { MusicSource } from '../shared/search'

export interface CredentialCipher {
  isEncryptionAvailable(): boolean
  encryptString(value: string): Buffer
  decryptString(value: Buffer): string
}
export class CredentialStoreError extends Error {}
const platforms = new Set(['netease', 'qq', 'kugou', 'spotify', 'apple'])

export class PlatformCredentialVault {
  private queues = new Map<MusicSource, Promise<unknown>>()
  constructor(private directory: string, private cipher: CredentialCipher) {}
  private serial<T>(platform: MusicSource, operation: () => Promise<T>): Promise<T> {
    const pending = (this.queues.get(platform) || Promise.resolve()).then(operation)
    this.queues.set(platform, pending.catch(() => {}))
    return pending
  }
  private path(platform: MusicSource): string { return join(this.directory, 'auth', platform + '.json') }
  private async file(path: string): Promise<string | null> {
    try { return await readFile(path, 'utf8') }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
  }
  private decode(raw: string, platform: MusicSource, legacy = false): string {
    if (!this.cipher.isEncryptionAvailable()) throw new CredentialStoreError('系统加密服务暂不可用，请稍后重试。')
    const saved = JSON.parse(raw)
    const encrypted = legacy ? saved.encryptedCookie : saved.encryptedCredential
    if ((legacy ? saved.version !== 1 : saved.version !== 2 || saved.platform !== platform) || typeof encrypted !== 'string') throw new Error('Invalid credential envelope')
    const value = this.cipher.decryptString(Buffer.from(encrypted, 'base64'))
    if (!value) throw new Error('Empty credential')
    return value
  }
  private async save(platform: MusicSource, credential: string): Promise<void> {
    if (!this.cipher.isEncryptionAvailable()) throw new CredentialStoreError('系统加密服务暂不可用，无法保存登录状态。')
    await mkdir(join(this.directory, 'auth'), { recursive: true, mode: 0o700 })
    const path = this.path(platform)
    const envelope = { version: 2, platform, encryptedCredential: this.cipher.encryptString(credential).toString('base64') }
    await writeFile(path + '.tmp', JSON.stringify(envelope), { encoding: 'utf8', mode: 0o600 })
    await rename(path + '.tmp', path)
  }
  forPlatform(platform: MusicSource): AuthStore {
    if (!platforms.has(platform)) throw new CredentialStoreError('音乐平台无效。')
    return {
      read: () => this.serial(platform, async () => {
        try {
          const current = await this.file(this.path(platform))
          if (current !== null) return this.decode(current, platform)
          // Only Netease owns the old single-platform file. Migration is atomic and encrypted.
          if (platform !== 'netease') return null
          const legacyPath = join(this.directory, 'auth.json')
          const legacy = await this.file(legacyPath)
          if (legacy === null) return null
          const credential = this.decode(legacy, platform, true)
          await this.save(platform, credential)
          await rm(legacyPath, { force: true })
          return credential
        } catch (error) {
          if (error instanceof CredentialStoreError) throw error
          throw new CredentialStoreError('无法读取该平台的本地登录状态，请重新登录。')
        }
      }),
      write: credential => this.serial(platform, async () => {
        if (typeof credential !== 'string' || !credential.trim()) throw new CredentialStoreError('登录凭证不能为空。')
        try { await this.save(platform, credential) }
        catch (error) {
          if (error instanceof CredentialStoreError) throw error
          throw new CredentialStoreError('无法保存该平台的登录状态，请检查存储空间。')
        }
      }),
      clear: () => this.serial(platform, async () => {
        try {
          await rm(this.path(platform), { force: true })
          await rm(this.path(platform) + '.tmp', { force: true })
          if (platform === 'netease') await rm(join(this.directory, 'auth.json'), { force: true })
        } catch { throw new CredentialStoreError('无法清除该平台的本地登录状态，请稍后重试。') }
      })
    }
  }
}
