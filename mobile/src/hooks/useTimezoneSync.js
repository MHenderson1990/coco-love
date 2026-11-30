import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { updateMe } from '../api/user';

function deviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch (err) {
    return null;
  }
}

// keeps the account's time zone in step with the phone's, so notifications
// arrive at the chosen local time when traveling
export default function useTimezoneSync(user) {
  let known = useRef(undefined);

  useEffect(() => {
    if (!user) return undefined;
    known.current = undefined;

    function sync() {
      if (known.current === undefined) known.current = user.timezone || null;
      let tz = deviceTimezone();
      if (!tz || tz === known.current) return;
      let previous = known.current;
      known.current = tz;
      updateMe({ timezone: tz }).catch(() => {
        known.current = previous;
      });
    }

    sync();
    let sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => sub.remove();
  }, [user?._id]);
}