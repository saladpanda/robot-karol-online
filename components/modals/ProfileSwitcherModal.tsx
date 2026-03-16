import { closeModal } from '../../lib/commands/modal'
import { hydrateFromHash } from '../../lib/commands/router'
import {
  createProfile,
  deleteProfile,
  getActiveProfileId,
  getProfiles,
  setActiveProfileId,
} from '../../lib/storage/storage'
import { useCore } from '../../lib/state/core'
import { useState } from 'react'

export function ProfileSwitcherModal() {
  const core = useCore()
  const [newName, setNewName] = useState('')
  const [profiles, setProfiles] = useState(() => getProfiles())
  const activeProfileId = getActiveProfileId()

  return (
    <div
      className="bg-black/20 fixed inset-0 flex justify-center items-center z-[350]"
      onClick={() => {
        closeModal(core)
      }}
    >
      <div
        className="w-[520px] max-w-[95vw] bg-white rounded-xl shadow-xl p-4"
        onClick={(e) => {
          e.stopPropagation()
        }}
      >
        <h2 className="text-xl font-bold">{core.strings.profile.switchUser}</h2>
        <p className="text-sm text-gray-600 mt-1 mb-3">
          {core.strings.profile.current}:{' '}
          <strong>
            {profiles.find((p) => p.id === activeProfileId)?.name ||
              core.strings.profile.noname}
          </strong>
        </p>

        <div className="space-y-2 max-h-[45vh] overflow-auto pr-1">
          {profiles.length === 0 ? (
            <p className="italic text-gray-500">
              {core.strings.profile.noProfiles}
            </p>
          ) : (
            profiles.map((profile) => (
              <div
                key={profile.id}
                className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded px-3 py-2"
              >
                <button
                  className="text-left flex-1 hover:underline"
                  onClick={async () => {
                    setActiveProfileId(profile.id)
                    closeModal(core)
                    await hydrateFromHash(core)
                  }}
                >
                  {profile.name || core.strings.profile.noname}
                  {profile.id === activeProfileId && (
                    <span className="ml-2 text-green-700">
                      ({core.strings.profile.current})
                    </span>
                  )}
                </button>
                <button
                  className="ml-3 text-red-600 hover:underline"
                  onClick={async () => {
                    const ok = confirm(core.strings.profile.deleteConfirm)
                    if (!ok) return
                    if (!deleteProfile(profile.id)) return
                    const shouldReload = profile.id === activeProfileId
                    setProfiles(getProfiles())
                    if (shouldReload) {
                      await hydrateFromHash(core)
                    }
                  }}
                >
                  {core.strings.profile.deleteUser}
                </button>
              </div>
            ))
          )}
        </div>

        <form
          className="mt-4 border-t pt-4"
          onSubmit={async (e) => {
            e.preventDefault()
            const trimmed = newName.trim()
            if (!trimmed) return
            createProfile(trimmed)
            setNewName('')
            setProfiles(getProfiles())
            closeModal(core)
            await hydrateFromHash(core)
          }}
        >
          <label className="block text-sm text-gray-700 mb-1">
            {core.strings.profile.createUser}
          </label>
          <div className="flex gap-2">
            <input
              className="flex-1 border rounded px-3 py-1.5"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value)
              }}
              maxLength={30}
              placeholder={core.strings.profile.namePlaceholder}
            />
            <button
              className="px-3 py-1.5 bg-green-200 hover:bg-green-300 rounded disabled:bg-gray-200"
              disabled={!newName.trim()}
              type="submit"
            >
              {core.strings.nameModal.start}
            </button>
          </div>
        </form>

        <div className="text-right mt-4">
          <button
            className="px-2 py-0.5 bg-gray-200 hover:bg-gray-300 rounded"
            onClick={() => {
              closeModal(core)
            }}
          >
            {core.strings.profile.close}
          </button>
        </div>
      </div>
    </div>
  )
}
