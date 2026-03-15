// manage session and local storage data

import { questList } from '../data/overview'
import { Core } from '../state/core'
import type {
  EditorSessionSnapshot,
  KarolmaniaProgress_WILL_BE_STORED_ON_CLIENT,
  QuestSessionData_MUST_STAY_COMPATIBLE,
  Settings,
} from '../state/types'

const userIdKey = 'robot_karol_online_tmp_id'
const userNameKey = 'robot_karol_online_name'
const questKey = (id: number) => `karol_quest_beta_${id}`
const persistKey = 'karol_quest_beta_persist'
const lngKey = 'robot_karol_online_lng'
const robotImageKey = 'robot_karol_online_robot_image'
const karolmaniaCarouselIndexKey =
  'robot_karol_online_karolmania_carousel_index'
const karolmaniaMusicEnabledKey = 'robot_karol_online_karolmania_music_enabled'
const karolmaniaSoundEffectsEnabledKey =
  'robot_karol_online_karolmania_sound_effects_enabled'
const karolmaniaProgressKey = 'robot_karol_online_karolmania_progress'
const miniProjectCollapsedKey = 'robot_karol_online_mini_project_collapsed'
const profilesStorageKey = 'robot_karol_online_profiles_v1'
const activeProfileStorageKey = 'robot_karol_online_active_profile_v1'
const guestProfileId = 'guest'

interface StoredProfile {
  id: string
  name: string
  createdAt: number
}

function createProfileId() {
  return `p_${Math.random().toString(36).slice(2, 10)}`
}

function normalizeProfileName(name: string) {
  return name
    .trim()
    .replace(/[<>"'&]/g, '')
    .slice(0, 30)
}

function scopedKey(key: string, profileId: string) {
  return `robot_karol_profile_${profileId}_${key}`
}

function scopedCurrentKey(key: string) {
  return scopedKey(key, getActiveProfileIdInternal())
}

function readProfiles(): StoredProfile[] {
  try {
    const raw = localStorage.getItem(profilesStorageKey)
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredProfile[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter((p) => p && p.id)
  } catch {
    return []
  }
}

function writeProfiles(profiles: StoredProfile[]) {
  localStorage.setItem(profilesStorageKey, JSON.stringify(profiles))
}

function ensureGuestStorage() {
  if (
    !sessionStorage.getItem(scopedKey(userIdKey, guestProfileId)) &&
    !localStorage.getItem(scopedKey(userIdKey, guestProfileId))
  ) {
    sessionStorage.setItem(
      scopedKey(userIdKey, guestProfileId),
      Math.random().toString(),
    )
  }
  if (
    !sessionStorage.getItem(scopedKey(lngKey, guestProfileId)) &&
    !localStorage.getItem(scopedKey(lngKey, guestProfileId))
  ) {
    sessionStorage.setItem(scopedKey(lngKey, guestProfileId), 'de')
  }
  localStorage.removeItem(scopedKey(persistKey, guestProfileId))
}

function getActiveProfileIdInternal() {
  ensureProfilesInitialized()
  const fromLocal = localStorage.getItem(activeProfileStorageKey)
  const fromSession = sessionStorage.getItem(activeProfileStorageKey)
  const id = fromLocal || fromSession
  const profiles = readProfiles()

  if (id === guestProfileId) {
    ensureGuestStorage()
    return guestProfileId
  }

  if (id && profiles.some((p) => p.id === id)) {
    return id
  }

  if (profiles.length === 0) {
    localStorage.setItem(activeProfileStorageKey, guestProfileId)
    sessionStorage.setItem(activeProfileStorageKey, guestProfileId)
    ensureGuestStorage()
    return guestProfileId
  }

  const fallback = profiles[0].id
  localStorage.setItem(activeProfileStorageKey, fallback)
  sessionStorage.setItem(activeProfileStorageKey, fallback)
  return fallback
}

function ensureProfilesInitialized() {
  if (readProfiles().length > 0) {
    return
  }

  localStorage.setItem(activeProfileStorageKey, guestProfileId)
  sessionStorage.setItem(activeProfileStorageKey, guestProfileId)
  ensureGuestStorage()
}

export function getProfiles() {
  ensureProfilesInitialized()
  return readProfiles()
}

export function getActiveProfileId() {
  return getActiveProfileIdInternal()
}

export function setActiveProfileId(profileId: string) {
  ensureProfilesInitialized()
  const profiles = readProfiles()
  if (!profiles.some((p) => p.id === profileId)) {
    return false
  }
  localStorage.setItem(activeProfileStorageKey, profileId)
  sessionStorage.setItem(activeProfileStorageKey, profileId)
  return true
}

export function createProfile(name: string) {
  ensureProfilesInitialized()
  const normalizedName = normalizeProfileName(name)
  const profile: StoredProfile = {
    id: createProfileId(),
    name: normalizedName,
    createdAt: Date.now(),
  }
  const profiles = readProfiles()
  profiles.push(profile)
  writeProfiles(profiles)

  const initialLng = getLng()
  localStorage.setItem(
    scopedKey(userIdKey, profile.id),
    Math.random().toString(),
  )
  localStorage.setItem(scopedKey(userNameKey, profile.id), profile.name)
  localStorage.setItem(scopedKey(persistKey, profile.id), '1')
  localStorage.setItem(scopedKey(lngKey, profile.id), initialLng)
  sessionStorage.setItem(scopedKey(lngKey, profile.id), initialLng)

  setActiveProfileId(profile.id)
  return profile
}

export function renameProfile(profileId: string, name: string) {
  ensureProfilesInitialized()
  const profiles = readProfiles()
  const profile = profiles.find((p) => p.id === profileId)
  if (!profile) return false
  profile.name = normalizeProfileName(name)
  writeProfiles(profiles)
  if (localStorage.getItem(scopedKey(persistKey, profileId))) {
    localStorage.setItem(scopedKey(userNameKey, profileId), profile.name)
  } else {
    localStorage.removeItem(scopedKey(userNameKey, profileId))
  }
  sessionStorage.setItem(scopedKey(userNameKey, profileId), profile.name)
  return true
}

export function deleteProfile(profileId: string) {
  ensureProfilesInitialized()
  const profiles = readProfiles()
  const remaining = profiles.filter((p) => p.id !== profileId)
  if (remaining.length === profiles.length) {
    return false
  }
  writeProfiles(remaining)

  const keysToDelete = [
    userIdKey,
    userNameKey,
    persistKey,
    lngKey,
    robotImageKey,
    karolmaniaCarouselIndexKey,
    karolmaniaMusicEnabledKey,
    karolmaniaSoundEffectsEnabledKey,
    miniProjectCollapsedKey,
    karolmaniaProgressKey,
  ]
  for (const key of keysToDelete) {
    localStorage.removeItem(scopedKey(key, profileId))
    sessionStorage.removeItem(scopedKey(key, profileId))
  }
  for (const id of questList) {
    localStorage.removeItem(scopedKey(questKey(id), profileId))
    sessionStorage.removeItem(scopedKey(questKey(id), profileId))
  }

  if (getActiveProfileIdInternal() === profileId) {
    if (remaining.length > 0) {
      setActiveProfileId(remaining[0].id)
    } else {
      localStorage.setItem(activeProfileStorageKey, guestProfileId)
      sessionStorage.setItem(activeProfileStorageKey, guestProfileId)
      ensureGuestStorage()
    }
  }
  return true
}

export function getUserId() {
  const key = scopedCurrentKey(userIdKey)
  if (!sessionStorage.getItem(key) && !localStorage.getItem(key)) {
    sessionStorage.setItem(key, Math.random().toString())
  }

  return localStorage.getItem(key) ?? sessionStorage.getItem(key)
}

export function getUserName() {
  const key = scopedCurrentKey(userNameKey)
  return (localStorage.getItem(key) ?? sessionStorage.getItem(key) ?? '').trim()
}

export function getLng() {
  const key = scopedCurrentKey(lngKey)
  return (localStorage.getItem(key) || sessionStorage.getItem(key) || 'de') ==
    'de'
    ? 'de'
    : 'en'
}

export function setLngStorage(lng: 'de' | 'en') {
  const key = scopedCurrentKey(lngKey)
  if (isPersisted()) {
    localStorage.setItem(key, lng)
  }
  sessionStorage.setItem(key, lng)
}

export function setRobotImage(image?: string | null) {
  const key = scopedCurrentKey(robotImageKey)
  if (image) {
    localStorage.setItem(key, image)
  }
}

export function getRobotImage() {
  return localStorage.getItem(scopedCurrentKey(robotImageKey))
}

export function isPersisted() {
  return !!localStorage.getItem(scopedCurrentKey(persistKey))
}

export function setUserName(name: string) {
  const key = scopedCurrentKey(userNameKey)
  renameProfile(getActiveProfileIdInternal(), name)
  if (isPersisted()) {
    localStorage.setItem(key, name)
  }
  sessionStorage.setItem(key, name)
}

export function getQuestData(id: number) {
  const key = scopedCurrentKey(questKey(id))
  const rawSes = sessionStorage.getItem(key)
  const rawLoc = localStorage.getItem(key)
  if (rawLoc) {
    return JSON.parse(rawLoc) as QuestSessionData_MUST_STAY_COMPATIBLE
  }
  if (rawSes) {
    return JSON.parse(rawSes) as QuestSessionData_MUST_STAY_COMPATIBLE
  }
  return null
}

export function setQuestData(data: QuestSessionData_MUST_STAY_COMPATIBLE) {
  const key = scopedCurrentKey(questKey(data.id))
  if (isPersisted()) {
    localStorage.setItem(key, JSON.stringify(data))
  }
  sessionStorage.setItem(key, JSON.stringify(data))
}

export function saveToJSON(core: Core) {
  let data: Record<string, any> = {
    [userIdKey]: getUserId(),
    [userNameKey]: getUserName(),
    [persistKey]: isPersisted(),
    [lngKey]: getLng(),
    [robotImageKey]: getRobotImage(),
    [karolmaniaProgressKey]: getKarolmaniaProgress(),
  }
  for (const id of questList) {
    const questData = getQuestData(id)
    if (questData != null) {
      data[questKey(id)] = questData
    }
  }

  const blob = new Blob([JSON.stringify(data)], { type: 'text/json' })
  const link = document.createElement('a')

  link.download = `${new Date().toISOString().substring(0, 10)}-${
    getUserName()
      ? `${getUserName().replace(/[^A-Za-z0-9äüöÄÜÖß]/g, '_')}-`
      : ''
  }${core.strings.overview.gameState}_robot_karol_online.json`
  link.href = window.URL.createObjectURL(blob)
  link.dataset.downloadurl = ['text/json', link.download, link.href].join(':')

  const evt = new MouseEvent('click', {
    view: window,
    bubbles: true,
    cancelable: true,
  })

  link.dispatchEvent(evt)
  link.remove()
}

export async function loadFromJSON() {
  return new Promise((res, rej) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'

    const reader = new FileReader()
    reader.addEventListener('load', (e) => {
      if (e.target != null && typeof e.target.result === 'string') {
        const data = JSON.parse(e.target.result)
        const persistStorageKey = scopedCurrentKey(persistKey)
        if (data[persistKey]) {
          localStorage.setItem(persistStorageKey, '1')
        } else {
          localStorage.removeItem(persistStorageKey)
        }
        setUserName(data[userNameKey])
        //setAppearance(data[appearanceKey])
        for (const id of questList) {
          const questData = data[questKey(id)]
          if (questData != null) {
            setQuestData(questData)
          }
        }
        setLngStorage(data[lngKey])
        setRobotImage(data[robotImageKey])
        setKarolmaniaProgress(data[karolmaniaProgressKey])
        res(true)
      }
      rej(false)
    })

    input.addEventListener('change', () => {
      if (input.files != null) {
        let file = input.files[0]
        reader.readAsText(file)
      }
    })

    const evt = new MouseEvent('click', {
      view: window,
      bubbles: true,
      cancelable: true,
    })

    input.dispatchEvent(evt)
  })
}

export function copySessionToLocal() {
  const profileId = getActiveProfileIdInternal()

  localStorage.setItem(
    scopedKey(userIdKey, profileId),
    sessionStorage.getItem(scopedKey(userIdKey, profileId)) ?? '',
  )

  localStorage.setItem(scopedKey(persistKey, profileId), '1')

  localStorage.setItem(
    scopedKey(userNameKey, profileId),
    sessionStorage.getItem(scopedKey(userNameKey, profileId)) ?? '',
  )

  localStorage.setItem(
    scopedKey(lngKey, profileId),
    sessionStorage.getItem(scopedKey(lngKey, profileId)) ?? 'de',
  )

  for (const id of questList) {
    const qd = getQuestData(id)
    if (qd) {
      localStorage.setItem(
        scopedKey(questKey(id), profileId),
        JSON.stringify(qd),
      )
    }
  }
}

export function copyLocalToSession() {
  const profileId = getActiveProfileIdInternal()

  sessionStorage.setItem(
    scopedKey(userIdKey, profileId),
    localStorage.getItem(scopedKey(userIdKey, profileId)) ?? '',
  )
  localStorage.removeItem(scopedKey(userIdKey, profileId))

  localStorage.removeItem(scopedKey(persistKey, profileId))

  sessionStorage.setItem(
    scopedKey(userNameKey, profileId),
    localStorage.getItem(scopedKey(userNameKey, profileId)) ?? '',
  )
  localStorage.removeItem(scopedKey(userNameKey, profileId))

  sessionStorage.setItem(
    scopedKey(lngKey, profileId),
    localStorage.getItem(scopedKey(lngKey, profileId)) ?? '',
  )
  localStorage.removeItem(scopedKey(lngKey, profileId))

  for (const id of questList) {
    const qd = getQuestData(id)
    if (qd) {
      localStorage.removeItem(scopedKey(questKey(id), profileId))
      sessionStorage.setItem(
        scopedKey(questKey(id), profileId),
        JSON.stringify(qd),
      )
    }
  }
}

export function resetStorage() {
  const profileId = getActiveProfileIdInternal()
  for (const id of questList) {
    localStorage.removeItem(scopedKey(questKey(id), profileId))
    sessionStorage.removeItem(scopedKey(questKey(id), profileId))
  }
  localStorage.removeItem(scopedKey(karolmaniaProgressKey, profileId))
  sessionStorage.removeItem(scopedKey(karolmaniaProgressKey, profileId))
}

export function saveEditorSnapshot(core: Core) {
  // create a snapshot
  const snapshot: EditorSessionSnapshot = {
    settings: core.ws.settings,
    editor: core.ws.editor,
    quest: core.ws.quest,
    code: core.ws.code,
    javaCode: core.ws.javaCode,
    pythonCode: core.ws.pythonCode,
    isChatMode: core.ws.ui.isChatMode,
  }
  sessionStorage.setItem(
    'robot_karol_online_session_snapshot',
    JSON.stringify(snapshot),
  )
}

export function restoreEditorSnapshot(core: Core) {
  try {
    const snapshotRaw = sessionStorage.getItem(
      'robot_karol_online_session_snapshot',
    )
    if (snapshotRaw) {
      const snapshot = JSON.parse(snapshotRaw) as EditorSessionSnapshot
      core.mutateWs((ws) => {
        ws.settings = snapshot.settings
        ws.editor = snapshot.editor
        ws.quest = snapshot.quest
        ws.code = snapshot.code
        ws.javaCode = snapshot.javaCode
        ws.pythonCode = snapshot.pythonCode
        ws.ui.needsTextRefresh = true
        ws.ui.isChatMode = snapshot.isChatMode
        if (snapshot.isChatMode) {
          ws.ui.lockLanguage = 'python-pro'
        }
      })
    }
  } catch (e) {}
}

export function deleteEditorSnapshot() {
  sessionStorage.removeItem('robot_karol_online_session_snapshot')
}

export function setOverviewScroll(scroll: number) {
  sessionStorage.setItem(
    'robot_karol_online_overview_scroll',
    scroll.toString(),
  )
}
export function getOverviewScroll() {
  const scroll = sessionStorage.getItem('robot_karol_online_overview_scroll')
  if (scroll) {
    return parseInt(scroll)
  }
  return 0
}

export function setLearningPathScroll(scroll: number) {
  sessionStorage.setItem(
    'robot_karol_online_learning_path_scroll',
    scroll.toString(),
  )
}

export function getLearningPathScroll() {
  const scroll = sessionStorage.getItem(
    'robot_karol_online_learning_path_scroll',
  )
  if (scroll) {
    return parseInt(scroll)
  }
  return 0
}

export function setQuestReturnToMode(mode: 'path' | 'overview' | 'demo') {
  sessionStorage.setItem('robot_karol_online_quest_return_to', mode)
}

export function getQuestReturnToMode() {
  const mode = sessionStorage.getItem('robot_karol_online_quest_return_to')
  if (mode) {
    return mode as 'path' | 'overview' | 'demo'
  }
  return 'path'
}

export function setLockToKarolCode() {
  sessionStorage.setItem('robot_karol_online_lock_to_karol_code', '1')
}

export function getLockToKarolCode() {
  return !!sessionStorage.getItem('robot_karol_online_lock_to_karol_code')
}

export function setPreferredQuestSettings(
  mode: Settings['mode'],
  language: Settings['language'],
) {
  sessionStorage.setItem(
    'robot_karol_online_preferred_quest_settings',
    JSON.stringify({ mode, language }),
  )
}

export function restorePreferredQuestSettings(core: Core) {
  const raw = sessionStorage.getItem(
    'robot_karol_online_preferred_quest_settings',
  )
  if (raw) {
    const { mode, language } = JSON.parse(raw)
    core.mutateWs((ws) => {
      ws.settings.mode = mode
      ws.settings.language = language
    })
  }
}

export function setKarolmaniaCarouselIndex(index: number) {
  sessionStorage.setItem(karolmaniaCarouselIndexKey, index.toString())
}

export function getKarolmaniaCarouselIndex() {
  const index = sessionStorage.getItem(karolmaniaCarouselIndexKey)
  if (index !== null) {
    return parseInt(index)
  }
  return 0
}

export function setKarolmaniaMusicEnabled(enabled: boolean) {
  sessionStorage.setItem(karolmaniaMusicEnabledKey, enabled ? '1' : '0')
}

export function getKarolmaniaMusicEnabled() {
  const value = sessionStorage.getItem(karolmaniaMusicEnabledKey)
  if (value === null) {
    return true // Default to music enabled if not set
  }
  return value === '1'
}

export function setKarolmaniaSoundEffectsEnabled(enabled: boolean) {
  sessionStorage.setItem(karolmaniaSoundEffectsEnabledKey, enabled ? '1' : '0')
}

export function getKarolmaniaSoundEffectsEnabled() {
  const value = sessionStorage.getItem(karolmaniaSoundEffectsEnabledKey)
  if (value === null) {
    return true // Default to sound effects enabled if not set
  }
  return value === '1'
}

// Functions for Karolmania high scores
export function getKarolmaniaProgress(): KarolmaniaProgress_WILL_BE_STORED_ON_CLIENT {
  const progressData = localStorage.getItem(
    scopedCurrentKey(karolmaniaProgressKey),
  )
  if (!progressData) {
    return { levels: {} }
  }

  try {
    return JSON.parse(
      progressData,
    ) as KarolmaniaProgress_WILL_BE_STORED_ON_CLIENT
  } catch (e) {
    // If there's an error parsing the data, return a new empty object
    return { levels: {} }
  }
}

export function setKarolmaniaProgress(
  progress: KarolmaniaProgress_WILL_BE_STORED_ON_CLIENT,
) {
  localStorage.setItem(
    scopedCurrentKey(karolmaniaProgressKey),
    JSON.stringify(progress),
  )
}

export function saveKarolmaniaHighScore(
  levelId: number,
  timeInSeconds: number,
): boolean {
  const progress = getKarolmaniaProgress()

  // Check if this is a new personal best
  const isNewPB =
    !progress.levels[levelId] || timeInSeconds < progress.levels[levelId].pb

  if (isNewPB) {
    // Save the new personal best
    if (!progress.levels[levelId]) {
      progress.levels[levelId] = { pb: timeInSeconds }
    } else {
      progress.levels[levelId].pb = timeInSeconds
    }

    // Save to localStorage
    localStorage.setItem(
      scopedCurrentKey(karolmaniaProgressKey),
      JSON.stringify(progress),
    )
  }

  return isNewPB
}

export function getBestTimeForLevel(levelId: number): number | null {
  const progress = getKarolmaniaProgress()
  return progress.levels[levelId]?.pb || null
}

export function setMiniProjectCollapsed(collapsed: boolean) {
  sessionStorage.setItem(miniProjectCollapsedKey, collapsed ? '1' : '0')
}

export function getMiniProjectCollapsed(): boolean {
  const value = sessionStorage.getItem(miniProjectCollapsedKey)
  return value === '1'
}
