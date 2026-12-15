import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Bell, BellOff, Volume2, VolumeX } from 'lucide-react';
import { activateInAppAudio, playInAppAlertChime, usePushNotifications } from '@/hooks/usePushNotifications';
import { enablePhoneAlerts, phoneAlertsSupported } from '@/lib/pushAlerts';
import { toast } from 'sonner';

export const NotificationSettings = () => {
  const {
    isSubscribed,
    permission,
    isSupported,
    inAppSoundEnabled,
    requestPermission,
    unsubscribe,
    setInAppSoundEnabled,
  } = usePushNotifications();

  /** Asks for permission, then links this device so alerts arrive when the app is closed. */
  const turnOn = async () => {
    const granted = await requestPermission();
    if (!granted || !phoneAlertsSupported()) return;
    try {
      await enablePhoneAlerts();
      toast.success('Phone alerts are on for this device.');
    } catch (e: any) {
      toast.error(e?.message ?? 'Could not link this device for alerts.');
    }
  };

  const handleToggleNotifications = async () => {
    if (isSubscribed) {
      await unsubscribe();
    } else {
      await turnOn();
    }
  };

  const testSound = async () => {
    await activateInAppAudio();
    playInAppAlertChime();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Browser Notifications
        </CardTitle>
        <CardDescription>
          Receive appointment reminders and health updates in your browser.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="push-notifications">Enable browser notifications</Label>
            <p className="text-sm text-muted-foreground">For appointments, consultations, and health updates.</p>
          </div>
          <Switch
            id="push-notifications"
            checked={isSubscribed}
            onCheckedChange={handleToggleNotifications}
            disabled={!isSupported || permission === 'denied'}
          />
        </div>

        {!isSupported && (
          <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground" role="status">
            This browser does not support system notifications. In-app alerts are still available while PrescriblyCare is open.
          </div>
        )}

        {permission === 'denied' && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm" role="alert">
            <p className="flex items-center gap-2 font-medium text-destructive">
              <BellOff className="h-4 w-4" />
              Browser notifications are blocked
            </p>
            <p className="mt-2 text-muted-foreground">
              PrescriblyCare cannot change this permission for you. To unblock it:
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
              <li>Select the site controls or lock icon beside the browser address.</li>
              <li>Open Site settings or Permissions, set Notifications to Allow, then reload this page.</li>
            </ol>
            <p className="mt-2 text-xs text-muted-foreground">
              On iPhone or iPad, add PrescriblyCare to your Home Screen, then allow its notifications in iOS Settings.
            </p>
          </div>
        )}

        {permission === 'default' && isSupported && (
          <Button onClick={turnOn} variant="outline" className="w-full">
            <Bell className="mr-2 h-4 w-4" />
            Enable browser notifications
          </Button>
        )}

        <div className="border-t pt-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="in-app-sound">In-app sound alerts</Label>
              <p className="text-sm text-muted-foreground">A short chime for new consultation and appointment alerts.</p>
            </div>
            <Switch
              id="in-app-sound"
              checked={inAppSoundEnabled}
              onCheckedChange={setInAppSoundEnabled}
              aria-label="Enable in-app sound alerts"
            />
          </div>
          <Button onClick={testSound} variant="outline" size="sm" className="mt-3">
            {inAppSoundEnabled ? <Volume2 className="mr-2 h-4 w-4" /> : <VolumeX className="mr-2 h-4 w-4" />}
            Test sound
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            In-app alerts appear while PrescriblyCare is open, even when browser notifications are blocked.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};