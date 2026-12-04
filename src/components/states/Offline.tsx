import { StateScreen } from "./StateScreen";

/** "No Internet Connection" (iOS NoInternetConnectionView): no button; it goes when the connection is back. */
export function Offline() {
  return (
    <StateScreen
      icon="signal-slash"
      title="No Internet Connection"
      titleAs="h2"
      message="Oops! It looks like you're offline. Please check your internet connection and try again."
    />
  );
}
