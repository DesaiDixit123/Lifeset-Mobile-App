import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface DropdownOption {
  id: string | number;
  name: string;
}

interface DropdownProps {
  label?: string;
  placeholder?: string;
  value: string;
  options: DropdownOption[];
  onSelect?: (option: DropdownOption) => void;
  onChangeText?: (text: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
  error?: string;
}

export default function Dropdown({
  label,
  placeholder = 'Select or type',
  value,
  options = [],
  onSelect,
  onChangeText,
  isLoading = false,
  disabled = false,
  error,
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value || '');
  const inputRef = useRef<TextInput>(null);
  const containerRef = useRef<View>(null);
  const isSelectingRef = useRef(false); // Track if selection is in progress
  const justSelectedRef = useRef(false); // Track if we just selected an option
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null); // Store blur timeout to clear if needed

  // Track the value we set when selecting, to detect when parent state updates
  const selectedValueRef = useRef<string>('');
  
  // Sync inputValue with value prop - ensure it updates when value changes
  // But don't override if we just selected an option (wait for parent state to update)
  useEffect(() => {
    const newValue = value || '';
    
    // If we just selected, check if the parent has updated the value prop
    if (justSelectedRef.current) {
      // If the value prop now matches what we selected, parent state has updated
      if (newValue === selectedValueRef.current) {
        if (__DEV__) {
          console.log('[Dropdown] Parent state updated after selection, value matches:', newValue);
        }
        justSelectedRef.current = false;
        selectedValueRef.current = '';
        // Ensure inputValue matches using functional update to get current value
        setInputValue((currentValue) => {
          if (currentValue !== newValue) {
            return newValue;
          }
          return currentValue;
        });
        return;
      }
      // If value prop is empty but we selected something, parent might not have updated yet
      // Keep our selected value
      if (!newValue && selectedValueRef.current) {
        if (__DEV__) {
          console.log('[Dropdown] Parent state not updated yet, keeping selected value:', selectedValueRef.current);
        }
        return;
      }
      // Value prop changed but doesn't match - might be a different update
      // Still wait a bit to see if parent catches up
      if (__DEV__) {
        console.log('[Dropdown] Waiting for parent state update. Expected:', selectedValueRef.current, 'Got:', newValue);
      }
      return;
    }
    
    // Normal sync - value prop changed (not from our selection)
    setInputValue((currentValue) => {
      // Only update if the value actually changed (to avoid unnecessary re-renders)
      if (newValue !== currentValue) {
        if (__DEV__ && newValue) {
          console.log('[Dropdown] Synced inputValue with value prop:', newValue);
        }
        return newValue;
      }
      return currentValue;
    });
  }, [value]); // Only depend on value prop

  // Ensure options is always an array and filter safely
  const safeOptions = Array.isArray(options) ? options : [];
  const safeInputValue = inputValue || '';
  
  // Normalize text for flexible matching - handles spacing variations
  // This handles cases like "I I T delhi" matching "IIT Delhi"
  const normalizeTextForMatching = (text: string): string => {
    return text
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '') // Remove all spaces for flexible matching
      .replace(/[.,\-_]/g, ''); // Remove common separators
  };

  // Filter options based on input value - flexible matching that handles spacing variations
  // This allows searching for "IIT Delhi" by typing "i", "ii", "delhi", "i i t delhi", "I I T Delhi", etc.
  const filteredOptions = safeOptions.filter((option) => {
    if (!option || !option.name) return false;
    
    const optionNameStr = String(option.name);
    if (!optionNameStr || optionNameStr.trim() === '') return false;
    
    const optionNameLower = optionNameStr.toLowerCase();
    const searchTextLower = safeInputValue.toLowerCase().trim();
    
    if (searchTextLower === '') return true; // Show all options when input is empty
    
    // Normalize both option name and search text by removing all spaces and special chars
    // This handles: "I I T delhi" → "iitdelhi" matches "IIT Delhi" → "iitdelhi"
    const optionNameNormalized = normalizeTextForMatching(optionNameStr);
    const searchTextNormalized = normalizeTextForMatching(safeInputValue);
    
    // PRIMARY MATCH: Space-agnostic normalized matching (handles spacing variations)
    // This is the most important match for cases like "I I T delhi" matching "IIT Delhi"
    if (optionNameNormalized.includes(searchTextNormalized)) {
      if (__DEV__ && safeInputValue.trim().length > 2) {
        console.log(`[Dropdown] Match found (normalized): "${safeInputValue}" → "${optionNameStr}"`);
      }
      return true;
    }
    
    // SECONDARY MATCH: Word-based matching for multi-word searches
    // Split search text into meaningful words (length > 1) and check if all appear
    const searchWords = searchTextLower.split(/\s+/).filter(word => word.length > 1);
    if (searchWords.length > 0) {
      // Check if all meaningful search words appear in the option name
      const allWordsMatch = searchWords.every(word => optionNameLower.includes(word));
      if (allWordsMatch) {
        if (__DEV__ && safeInputValue.trim().length > 2) {
          console.log(`[Dropdown] Match found (word-based): "${safeInputValue}" → "${optionNameStr}"`);
        }
        return true;
      }
    }
    
    // FALLBACK: Standard case-insensitive includes check on original text
    // This handles exact matches and simple partial matches
    if (optionNameLower.includes(searchTextLower)) {
      return true;
    }
    
    return false;
  });

  const handleSelect = (option: DropdownOption) => {
    if (!option) {
      if (__DEV__) {
        console.log('[Dropdown] handleSelect called with null/undefined option');
      }
      return;
    }
    
    // Extract option name - handle various option structures
    let optionName = '';
    if (typeof option === 'string') {
      optionName = option;
    } else if (option && typeof option === 'object') {
      optionName = (option as any).name || (option as any).label || (option as any).title || String(option);
    } else {
      optionName = String(option);
    }
    
    // Validate that we have a valid option name
    if (!optionName || optionName.trim() === '') {
      if (__DEV__) {
        console.error('[Dropdown] handleSelect: Invalid option name:', option);
      }
      return;
    }
    
    if (__DEV__) {
      console.log('[Dropdown] handleSelect called with option:', option);
      console.log('[Dropdown] Extracted option name:', optionName);
    }
    
    // Mark that we're selecting to prevent blur from closing dropdown
    isSelectingRef.current = true;
    
    // Store the selected value to track when parent state updates
    selectedValueRef.current = optionName.trim();
    
    // Mark that we just selected FIRST to prevent useEffect from resetting the value
    justSelectedRef.current = true;
    
    // Update internal state immediately for instant UI feedback
    // This ensures the value is displayed even if parent state update is delayed
    const trimmedName = optionName.trim();
    setInputValue(trimmedName);
    
    // Close dropdown FIRST to prevent blur interference
    setIsOpen(false);
    
    if (__DEV__) {
      console.log('[Dropdown] Selected:', trimmedName);
      console.log('[Dropdown] Current value prop:', value);
      console.log('[Dropdown] Input value set to:', trimmedName);
    }
    
    // Call callbacks SYNCHRONOUSLY to update parent state immediately
    // Call onSelect first (more specific), then onChangeText (for compatibility)
    try {
      if (onSelect) {
        if (__DEV__) {
          console.log('[Dropdown] Calling onSelect with option:', option);
        }
        onSelect(option);
      }
      if (onChangeText) {
        if (__DEV__) {
          console.log('[Dropdown] Calling onChangeText with:', trimmedName);
        }
        onChangeText(trimmedName);
      }
      
      if (__DEV__) {
        console.log('[Dropdown] Callbacks called successfully. Input value is:', trimmedName);
      }
    } catch (error) {
      if (__DEV__) {
        console.error('[Dropdown] Error calling callbacks:', error);
      }
    }
    
    // Blur input after a delay to ensure selection completes
    // The justSelectedRef will be cleared by useEffect when value prop updates
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.blur();
      }
      isSelectingRef.current = false;
      // If parent state hasn't updated after 500ms, clear the flag anyway
      // This prevents the dropdown from being stuck, but keep the input value
      if (justSelectedRef.current) {
        if (__DEV__) {
          console.log('[Dropdown] Parent state update delayed (>500ms), clearing justSelectedRef flag but keeping input value');
        }
        justSelectedRef.current = false;
        // Don't clear selectedValueRef - we want to keep the value displayed
        // selectedValueRef.current = '';
      }
    }, 500);
  };

  const handleTextChange = (text: string) => {
    const safeText = text || '';
    setInputValue(safeText);
    if (onChangeText) {
      onChangeText(safeText);
    }
    // Always show dropdown when typing (even with empty options) to allow free text input
    // The filteredOptions will be calculated and shown automatically if options exist
    setIsOpen(true);
    if (__DEV__ && safeText.trim().length > 0 && safeOptions.length > 0) {
      // Debug: Log filtered results count
      const normalized = (txt: string) => txt.toLowerCase().trim().replace(/\s+/g, '').replace(/[.,\-_]/g, '');
      const filtered = safeOptions.filter((opt: any) => {
        if (!opt || !opt.name) return false;
        const optNorm = normalized(String(opt.name));
        const searchNorm = normalized(safeText);
        return optNorm.includes(searchNorm) || String(opt.name).toLowerCase().includes(safeText.toLowerCase().trim());
      });
      console.log(`[Dropdown] Search: "${safeText}" → Found ${filtered.length} matches out of ${safeOptions.length} options`);
      if (filtered.length > 0 && filtered.length <= 5) {
        console.log(`[Dropdown] Matches:`, filtered.map((f: any) => f.name));
      }
    }
  };

  const handleFocus = () => {
    if (!disabled && !isLoading) {
      // Always show dropdown when focused (even with empty options) to allow free text input
      // The dropdown will show options if available, or allow typing free text
      setIsOpen(true);
    }
  };

  const handleBlur = (e: any) => {
    if (__DEV__) {
      console.log('[Dropdown] handleBlur called. isSelectingRef:', isSelectingRef.current, 'justSelectedRef:', justSelectedRef.current);
    }
    
    // Clear any existing blur timeout
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    
    // Don't close if selection is in progress or just completed
    if (isSelectingRef.current || justSelectedRef.current) {
      if (__DEV__) {
        console.log('[Dropdown] handleBlur: Selection in progress or just completed, ignoring blur completely');
      }
      // Refocus to prevent blur from taking effect
      setTimeout(() => {
        if (isSelectingRef.current && inputRef.current) {
          inputRef.current.focus();
        }
      }, 10);
      return;
    }
    
    // Delay closing to allow option selection
    // Use a longer delay to ensure option selection works before closing
    blurTimeoutRef.current = setTimeout(() => {
      // Double-check that selection didn't happen during the delay
      if (!isSelectingRef.current && !justSelectedRef.current) {
        if (__DEV__) {
          console.log('[Dropdown] handleBlur: Closing dropdown after delay');
        }
        setIsOpen(false);
      } else {
        if (__DEV__) {
          console.log('[Dropdown] handleBlur: Selection occurred during delay, not closing');
        }
      }
      blurTimeoutRef.current = null;
    }, 500); // Longer delay to allow for option selection
  };

  const toggleDropdown = () => {
    if (!disabled && !isLoading) {
      if (isOpen) {
        setIsOpen(false);
        inputRef.current?.blur();
      } else {
        setIsOpen(true);
        inputRef.current?.focus();
      }
    }
  };

  const selectedOption = safeOptions.find((opt) => opt && opt.name && String(opt.name) === String(inputValue || ''));

  // Dynamic z-index - increase when dropdown is open to ensure it appears above other fields
  const containerZIndex = isOpen ? 10000 : 10;
  const dropdownZIndex = isOpen ? 9999 : 0;

  return (
    <View ref={containerRef} style={[styles.container, { zIndex: containerZIndex }]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[
        styles.inputContainer,
        error && styles.inputError,
        disabled && styles.inputDisabled,
      ]}>
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          value={inputValue || ''}
          onChangeText={handleTextChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          editable={!disabled}
          selectTextOnFocus={false}
          blurOnSubmit={false} // Prevent blur on submit
          returnKeyType="done" // Don't trigger blur on return key
        />
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.dropdownIconButton}
            onPress={toggleDropdown}
            disabled={disabled}
            activeOpacity={0.7}
          >
            <Ionicons
              name={isOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.textTertiary}
            />
          </TouchableOpacity>
        )}
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Inline Dropdown List - Using very high z-index and elevation to appear above ScrollView content */}
      {isOpen && (
        <View
          style={[
            styles.dropdownContainer, 
            { 
              zIndex: dropdownZIndex, 
              elevation: Platform.OS === 'android' ? 25 : 0 
            }
          ]}
          onStartShouldSetResponder={() => {
            // Capture touches to prevent blur, but allow child to handle
            if (__DEV__) {
              console.log('[Dropdown] ✅ Dropdown container onStartShouldSetResponder - preventing blur');
            }
            isSelectingRef.current = true;
            justSelectedRef.current = true;
            // Clear any pending blur timeout
            if (blurTimeoutRef.current) {
              clearTimeout(blurTimeoutRef.current);
              blurTimeoutRef.current = null;
            }
            return true; // Capture touches to prevent parent ScrollView from interfering
          }}
          onResponderGrant={() => {
            // Touch granted - prevent blur
            if (__DEV__) {
              console.log('[Dropdown] ✅ Dropdown container onResponderGrant - touch captured');
            }
            isSelectingRef.current = true;
            justSelectedRef.current = true;
            if (blurTimeoutRef.current) {
              clearTimeout(blurTimeoutRef.current);
              blurTimeoutRef.current = null;
            }
          }}
          onResponderTerminationRequest={() => {
            // Allow child to take over
            if (__DEV__) {
              console.log('[Dropdown] Dropdown container onResponderTerminationRequest - allowing child');
            }
            return true; // Allow termination so child can handle
          }}
          onMoveShouldSetResponder={() => {
            // Also prevent blur on move
            if (__DEV__) {
              console.log('[Dropdown] Dropdown container onMoveShouldSetResponder');
            }
            return false; // Don't capture moves
          }}
        >
          {filteredOptions.length > 0 ? (
            <ScrollView
              style={styles.optionsList}
              contentContainerStyle={styles.optionsListContent}
              keyboardShouldPersistTaps="always"
              nestedScrollEnabled={true}
              showsVerticalScrollIndicator={true}
              indicatorStyle="black"
              bounces={false}
              pointerEvents="auto"
              scrollEnabled={true}
            >
              {filteredOptions.map((item, index) => {
                if (!item) return null;
                const itemId = item.id;
                const selectedId = selectedOption?.id;
                const isSelected = selectedId !== undefined && itemId !== undefined && String(selectedId) === String(itemId);
                const itemName = item.name || String(item) || '';
                const key = item && item.id !== undefined && item.id !== null ? String(item.id) : `option-${index}`;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.optionItem,
                      isSelected && styles.optionItemSelected,
                    ]}
                    onPressIn={(e) => {
                      // Mark selection in progress BEFORE onPress to prevent blur interference
                      e.stopPropagation(); // Stop event propagation
                      // Clear any pending blur timeout IMMEDIATELY
                      if (blurTimeoutRef.current) {
                        clearTimeout(blurTimeoutRef.current);
                        blurTimeoutRef.current = null;
                        if (__DEV__) {
                          console.log('[Dropdown] Cleared blur timeout in onPressIn');
                        }
                      }
                      // Set flags IMMEDIATELY
                      isSelectingRef.current = true;
                      justSelectedRef.current = true;
                      if (__DEV__) {
                        console.log('[Dropdown] ✅ Option onPressIn triggered for:', itemName);
                        console.log('[Dropdown] ✅ Flags set: isSelectingRef=true, justSelectedRef=true');
                      }
                      // Prevent blur by keeping focus
                      if (inputRef.current) {
                        inputRef.current.focus();
                      }
                    }}
                    onPress={(e) => {
                      e.stopPropagation(); // Stop event propagation
                      // Clear any pending blur timeout
                      if (blurTimeoutRef.current) {
                        clearTimeout(blurTimeoutRef.current);
                        blurTimeoutRef.current = null;
                      }
                      if (__DEV__) {
                        console.log('[Dropdown] ✅✅ Option onPress triggered for:', itemName);
                        console.log('[Dropdown] ✅✅ About to call handleSelect');
                      }
                      // Ensure flags are still set
                      isSelectingRef.current = true;
                      justSelectedRef.current = true;
                      // Call handleSelect immediately - this is the critical call
                      handleSelect(item);
                    }}
                    activeOpacity={0.7}
                    delayPressIn={0} // Remove delay to make selection faster
                    delayPressOut={0} // Remove delay
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                      ]}
                    >
                      {itemName}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={20} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : safeInputValue.trim().length > 0 ? (
            <View style={styles.noResultsContainer}>
              <Text style={styles.noResultsText}>
                No matches found for "{safeInputValue}"
              </Text>
            </View>
          ) : safeOptions.length === 0 ? (
            // Show message when no options available but allow free text input
            <View style={styles.noResultsContainer}>
              <Text style={styles.noResultsText}>
                Type to enter {label?.toLowerCase() || 'value'} (free text allowed)
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.sm,
    position: 'relative',
    zIndex: 10, // Increased from 1 to ensure proper stacking
  },
  label: {
    ...typography.captionBold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    fontSize: 13,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2, // Increased from 1 for better Android layering
    zIndex: 10,
  },
  inputError: {
    borderColor: colors.error,
  },
  inputDisabled: {
    backgroundColor: colors.gray100,
    opacity: 0.6,
  },
  input: {
    flex: 1,
    height: 44,
    paddingHorizontal: spacing.base,
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 15,
  },
  dropdownIconButton: {
    padding: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...typography.small,
    color: colors.textSecondary,
    fontSize: 12,
  },
  errorText: {
    ...typography.small,
    color: colors.error,
    marginTop: spacing.xs,
    marginLeft: spacing.sm,
  },
  dropdownContainer: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    zIndex: 9999, // Very high z-index to ensure it appears above all other fields
    marginTop: 4,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 20, // Very high elevation for Android to appear above all other elements
    maxHeight: 400, // Increased to show more items
    overflow: 'hidden', // Clip content within rounded borders
  },
  optionsList: {
    maxHeight: 400, // Increased to show more items
  },
  optionsListContent: {
    flexGrow: 0,
  },
  optionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionItemSelected: {
    backgroundColor: colors.primary + '10',
  },
  optionText: {
    ...typography.body,
    color: colors.textPrimary,
    flex: 1,
    fontSize: 14,
  },
  optionTextSelected: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
  },
  noResultsContainer: {
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
  },
  noResultsText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
});
