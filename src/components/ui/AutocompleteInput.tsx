import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface AutocompleteInputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  options: Array<{ id: string | number; name: string }>;
  onOptionSelect?: (option: { id: string | number; name: string }) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  isLoading?: boolean;
  error?: string;
  disabled?: boolean;
}

export default function AutocompleteInput({
  label,
  placeholder,
  value,
  onChangeText,
  options,
  onOptionSelect,
  searchQuery = '',
  onSearchChange,
  isLoading = false,
  error,
  disabled = false,
}: AutocompleteInputProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery);
  const inputRef = useRef<TextInput>(null);

  // Sync local search with parent if provided
  useEffect(() => {
    if (onSearchChange !== undefined) {
      setLocalSearchQuery(searchQuery);
    }
  }, [searchQuery, onSearchChange]);

  // Filter options based on search query
  const filteredOptions = options.filter((option) =>
    option.name.toLowerCase().includes(localSearchQuery.toLowerCase())
  );

  // Handle option selection
  const handleSelectOption = (option: { id: string | number; name: string }) => {
    onChangeText(option.name);
    if (onOptionSelect) {
      onOptionSelect(option);
    }
    setLocalSearchQuery('');
    setIsDropdownOpen(false);
    Keyboard.dismiss();
  };

  // Handle text input change
  const handleTextChange = (text: string) => {
    onChangeText(text);
    if (onSearchChange !== undefined) {
      onSearchChange(text);
    } else {
      setLocalSearchQuery(text);
    }
    if (!isDropdownOpen && text.length > 0) {
      setIsDropdownOpen(true);
    }
  };

  // Handle input focus
  const handleFocus = () => {
    if (!disabled && options.length > 0) {
      setIsDropdownOpen(true);
    }
  };

  // Handle input blur - delay to allow option selection
  const handleBlur = () => {
    setTimeout(() => {
      setIsDropdownOpen(false);
    }, 200);
  };

  // Toggle dropdown
  const toggleDropdown = () => {
    if (!disabled) {
      setIsDropdownOpen(!isDropdownOpen);
      if (!isDropdownOpen) {
        inputRef.current?.focus();
      } else {
        Keyboard.dismiss();
      }
    }
  };

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.inputContainer, error && styles.inputError, disabled && styles.inputDisabled]}>
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          value={value}
          onChangeText={handleTextChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          editable={!disabled}
          selectTextOnFocus={false}
        />
        {options.length > 0 && !disabled && (
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={toggleDropdown}
            activeOpacity={0.7}
          >
            <Ionicons
              name={isDropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.textTertiary}
            />
          </TouchableOpacity>
        )}
        {isLoading && (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        )}
      </View>
      
      {/* Dropdown - Use absolute positioning instead of Modal for better UX */}
      {isDropdownOpen && options.length > 0 && !disabled && (
        <View style={styles.dropdownWrapper}>
          <View style={styles.dropdownContainer}>
            {filteredOptions.length > 0 ? (
              <FlatList
                data={filteredOptions}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.optionItem}
                    onPress={() => handleSelectOption(item)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.optionText}>{item.name}</Text>
                    {value === item.name && (
                      <Ionicons name="checkmark" size={20} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                )}
                style={styles.optionsList}
                keyboardShouldPersistTaps="handled"
                maxToRenderPerBatch={10}
                windowSize={10}
                nestedScrollEnabled={true}
              />
            ) : (
              <View style={styles.noOptionsContainer}>
                <Text style={styles.noOptionsText}>No options found</Text>
                <Text style={styles.noOptionsSubtext}>You can type your own value</Text>
              </View>
            )}
          </View>
        </View>
      )}
      
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.base,
  },
  label: {
    ...typography.captionBold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  inputContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 50,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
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
    height: 50,
    paddingHorizontal: spacing.base,
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 17,
  },
  dropdownButton: {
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
  dropdownWrapper: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    zIndex: 1000,
    marginTop: spacing.xs,
  },
  dropdownContainer: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    maxHeight: 300,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionsList: {
    maxHeight: 300,
  },
  optionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionText: {
    ...typography.body,
    color: colors.textPrimary,
    flex: 1,
  },
  noOptionsContainer: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  noOptionsText: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  noOptionsSubtext: {
    ...typography.small,
    color: colors.textTertiary,
  },
  errorText: {
    ...typography.small,
    color: colors.error,
    marginTop: spacing.xs,
    marginLeft: spacing.sm,
  },
});
