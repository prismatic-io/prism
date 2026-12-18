import { Errors } from "incur";

// The API reports a disabled feature as a plain validation message with no code, so the
// text is the only signal available.
const API_MESSAGE = "This feature is not yet enabled for your organization.";

export const FEATURE_NOT_ENABLED = "FEATURE_NOT_ENABLED";

export const withFeatureFlagError = async <T>(request: () => Promise<T>): Promise<T> => {
  try {
    return await request();
  } catch (error) {
    if (error instanceof Error && error.message.includes(API_MESSAGE))
      throw new Errors.IncurError({
        code: FEATURE_NOT_ENABLED,
        exitCode: 1,
        retryable: false,
        message: "Monitoring is not yet enabled for your organization.",
      });
    throw error;
  }
};
