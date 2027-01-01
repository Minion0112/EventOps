/** Browsers have what `polyfills.ts` adds, but not working pop-up messages. */
import { Alert } from "react-native";

import { showAlert } from "../web/alertDialog";

Alert.alert = showAlert;
