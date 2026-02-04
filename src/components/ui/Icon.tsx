import React from 'react';
import { Ionicons, MaterialIcons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { IconConfig, IconLibrary } from '../../utils/icons';

interface IconProps {
  config: IconConfig;
  size?: number;
  color?: string;
  style?: any;
}

export default function Icon({ config, size = 24, color = '#000', style }: IconProps) {
  const { name, library } = config;
  
  const iconProps = {
    name: name as any,
    size,
    color,
    style,
  };
  
  switch (library) {
    case 'Ionicons':
      return <Ionicons {...iconProps} />;
    case 'MaterialIcons':
      return <MaterialIcons {...iconProps} />;
    case 'FontAwesome5':
      return <FontAwesome5 {...iconProps} />;
    case 'MaterialCommunityIcons':
      return <MaterialCommunityIcons {...iconProps} />;
    default:
      return <Ionicons name="help-circle" {...iconProps} />;
  }
}
















