import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { View, Text, Pressable } from 'react-native';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View className="flex-1 items-center justify-center bg-surface px-8">
          <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center mb-[8px]">
            Something went wrong
          </Text>
          <Text className="font-inter text-[14px] leading-[20px] text-foreground-muted text-center mb-[24px]">
            An unexpected error occurred. Please try again.
          </Text>
          <Pressable
            onPress={this.handleReset}
            className="bg-btn-primary rounded-[24px] px-[32px] py-[14px]"
          >
            <Text className="font-inter-semibold text-[14px] text-btn-primary-text">
              Try again
            </Text>
          </Pressable>
        </View>
      );
    }

    return this.props.children;
  }
}
