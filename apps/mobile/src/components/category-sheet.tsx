/**
 * CategorySheet — reusable bottom sheet for picking or creating a category.
 *
 * Props:
 *   visible      — controls Modal visibility
 *   onClose      — called when sheet is dismissed
 *   categories   — full list of unarchived categories
 *   recentIds    — up to 4 recent category ids (chip row, shown first)
 *   selectedId   — currently selected category id (or null)
 *   onSelect     — called with category id when a pick is made (sheet closes)
 *   onCreate     — called with the new Category after inline creation
 *
 * Design: bottom-anchored surface card, top corners radius 26, no extra deps.
 * Structure: chip row of recents → search field → full list → "New category".
 */

import { useState, useMemo } from 'react'
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native'
import { supabase } from '../lib/supabase'
import type { Category } from '@expense-tally/core'
import { theme } from '../lib/theme'

interface CategorySheetProps {
  visible: boolean
  onClose: () => void
  categories: Category[]
  recentIds: string[]
  selectedId: string | null
  onSelect: (categoryId: string) => void
  onCreate: (category: Category) => void
}

export function CategorySheet({
  visible,
  onClose,
  categories,
  recentIds,
  selectedId,
  onSelect,
  onCreate,
}: CategorySheetProps) {
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [showNewField, setShowNewField] = useState(false)

  // Recents chip row — categories that match recentIds in recency order
  const recentCategories = useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c]))
    return recentIds.flatMap((id) => {
      const c = map.get(id)
      return c ? [c] : []
    })
  }, [categories, recentIds])

  // Filtered full list (search applied)
  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return categories
    return categories.filter((c) => c.name.toLowerCase().includes(q))
  }, [categories, search])

  function handleSelect(id: string) {
    onSelect(id)
    onClose()
  }

  async function handleCreate() {
    const name = newName.trim()
    if (!name) return
    setCreating(true)
    setCreateError(null)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Not signed in')

      const { data, error } = await supabase
        .from('categories')
        .insert({ name, user_id: user.id })
        .select()
        .single()

      if (error) throw error
      if (!data) throw new Error('No data returned')

      onCreate(data)
      onSelect(data.id)
      setNewName('')
      setShowNewField(false)
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create category'
      setCreateError(msg)
    } finally {
      setCreating(false)
    }
  }

  function handleClose() {
    setSearch('')
    setNewName('')
    setShowNewField(false)
    setCreateError(null)
    onClose()
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      {/* Scrim */}
      <Pressable style={styles.scrim} onPress={handleClose} accessibilityLabel="Dismiss" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.kvContainer}
        pointerEvents="box-none"
      >
        <View style={styles.sheet}>
          {/* Drag handle */}
          <View style={styles.handle} />

          <Text style={styles.title}>Category</Text>

          {/* Recents chip row */}
          {recentCategories.length > 0 && (
            <View style={styles.chipsSection}>
              <Text style={styles.sectionLabel}>Recent</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipsRow}
                contentContainerStyle={styles.chipsContent}
              >
                {recentCategories.map((cat) => {
                  const active = cat.id === selectedId
                  return (
                    <Pressable
                      key={cat.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => handleSelect(cat.id)}
                      accessibilityRole="button"
                      accessibilityLabel={cat.name}
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {cat.name}
                      </Text>
                    </Pressable>
                  )
                })}
              </ScrollView>
            </View>
          )}

          {/* Search field */}
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Search categories…"
              placeholderTextColor={theme.muted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search categories"
            />
          </View>

          {/* Full list */}
          <ScrollView
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {filteredCategories.map((cat) => {
              const active = cat.id === selectedId
              return (
                <Pressable
                  key={cat.id}
                  style={[styles.listRow, active && styles.listRowActive]}
                  onPress={() => handleSelect(cat.id)}
                  accessibilityRole="button"
                  accessibilityLabel={cat.name}
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.listRowText, active && styles.listRowTextActive]}>
                    {cat.name}
                  </Text>
                  {active && <View style={styles.activeIndicator} />}
                </Pressable>
              )
            })}

            {filteredCategories.length === 0 && search.trim().length > 0 && (
              <Text style={styles.noResults}>No categories matching "{search}"</Text>
            )}

            {/* Inline new category */}
            {showNewField ? (
              <View style={styles.newCategoryRow}>
                <TextInput
                  style={styles.newCategoryInput}
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="Category name"
                  placeholderTextColor={theme.muted}
                  autoCapitalize="words"
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={handleCreate}
                  accessibilityLabel="New category name"
                />
                <Pressable
                  style={[styles.createBtn, creating && styles.createBtnDisabled]}
                  onPress={handleCreate}
                  disabled={creating || !newName.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Create category"
                >
                  {creating ? (
                    <ActivityIndicator size="small" color={theme.surface} />
                  ) : (
                    <Text style={styles.createBtnText}>Add</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.newCategoryTrigger}
                onPress={() => setShowNewField(true)}
                accessibilityRole="button"
                accessibilityLabel="Create new category"
              >
                <Text style={styles.newCategoryTriggerText}>+ New category</Text>
              </Pressable>
            )}

            {createError && (
              <Text
                style={styles.createError}
                accessibilityRole="alert"
              >
                {createError}
              </Text>
            )}

            {/* Spacer for keyboard */}
            <View style={{ height: 32 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.blackA40,
  },
  kvContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    maxHeight: '80%',
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.blackA14,
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    marginBottom: 16,
  },

  // Recents chips
  chipsSection: {
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: theme.font.medium,
    color: theme.muted,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipsRow: {
    flexGrow: 0,
  },
  chipsContent: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.blackA08,
    minHeight: 36,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: theme.pill,
    borderColor: theme.pill,
  },
  chipText: {
    fontSize: 13,
    fontFamily: theme.font.medium,
    color: theme.ink,
  },
  chipTextActive: {
    color: theme.surface,
  },

  // Search
  searchRow: {
    marginBottom: 8,
  },
  searchInput: {
    backgroundColor: theme.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.ink,
    minHeight: 48,
  },

  // Full list
  list: {
    flexShrink: 1,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.blackA08,
    minHeight: 48,
  },
  listRowActive: {
    // active row gets a subtle lime tint
  },
  listRowText: {
    flex: 1,
    fontSize: 15,
    color: theme.ink,
    fontFamily: theme.font.regular,
  },
  listRowTextActive: {
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },
  activeIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.accent,
    marginLeft: 8,
  },
  noResults: {
    fontSize: 14,
    color: theme.muted,
    paddingVertical: 20,
    textAlign: 'center',
  },

  // New category inline
  newCategoryTrigger: {
    paddingVertical: 16,
    minHeight: 48,
    justifyContent: 'center',
  },
  newCategoryTriggerText: {
    fontSize: 15,
    color: theme.pill,
    fontFamily: theme.font.medium,
  },
  newCategoryRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  newCategoryInput: {
    flex: 1,
    backgroundColor: theme.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.ink,
    minHeight: 48,
  },
  createBtn: {
    backgroundColor: theme.pill,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createBtnDisabled: {
    opacity: 0.5,
  },
  createBtnText: {
    color: theme.surface,
    fontSize: 14,
    fontFamily: theme.font.semibold,
  },
  createError: {
    fontSize: 13,
    color: theme.error,
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
})
