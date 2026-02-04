import { createNavigationContainerRef, StackActions } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef<any>();

/**
 * Resets the entire navigation stack to the Login screen.
 * Useful for logging out or handling expired sessions globally.
 */
export function resetToLogin() {
    if (navigationRef.isReady()) {
        navigationRef.reset({
            index: 0,
            routes: [{ name: 'Login' }],
        });
    }
}

/**
 * Navigates to a specific route by name with params.
 */
export function navigate(name: string, params?: any) {
    if (navigationRef.isReady()) {
        navigationRef.navigate(name as any, params as any);
    }
}

/**
 * Pushes a new screen onto the stack.
 */
export function push(...args: [string, any?]) {
    if (navigationRef.isReady()) {
        navigationRef.dispatch(StackActions.push(...args));
    }
}

/**
 * Goes back to the previous screen.
 */
export function goBack() {
    if (navigationRef.isReady()) {
        navigationRef.goBack();
    }
}
