import WeatherAirQualityLazy from "@/components/dashboard/WeatherAirQualityLazy";
import DashboardTabs from "@/components/dashboard/DashboardTabs";
import DailyAssistantWidget from "@/components/dashboard/DailyAssistantWidget";
import OrderedWidgetGroup from "@/components/dashboard/OrderedWidgetGroup";
import PollenWidget from "@/components/dashboard/PollenWidget";
import StartTabs from "@/components/dashboard/StartTabs";
import WeatherWidget from "@/components/dashboard/WeatherWidget";
import WidgetGate from "@/components/dashboard/WidgetGate";

import {
  getWidgetGroup,
} from "@/config/widgets";

import type {
  AppSettings,
} from "@/lib/app-settings-client";

import {
  buildDashboardWidgets,
} from "@/lib/dashboard-widgets";

type DashboardProps = {
  initialSettings: AppSettings;
};

const startEverydayConfig =
  getWidgetGroup("start-everyday");

const weatherConfig =
  getWidgetGroup("weather");

const weatherContentMap = {
  weather: <WeatherWidget />,
  "gothenburg-air-quality": <WeatherAirQualityLazy />,
  pollen: <PollenWidget />,
};

export default function Dashboard({
  initialSettings,
}: DashboardProps) {
  const everydayWidget =
    startEverydayConfig.widgets[0];

  const weatherContent = (
    <OrderedWidgetGroup
      wrapperClassName="grid w-full min-w-0 grid-cols-12 gap-5"
      itemComponent={WidgetGate}
      widgets={buildDashboardWidgets(
        weatherConfig,
        weatherContentMap
      )}
    />
  );

  const renderStartContent = (startTab: "everyday" | "home" | "shopping" | "school" | "vardag") => (
    <div className="w-full min-w-0">
      <StartTabs selectedTab={startTab} hideNavigation
        everydayContent={
          everydayWidget ? (
            <WidgetGate
              widgetId={everydayWidget.id}
              className={
                everydayWidget.dashboardClassName
              }
            >
              <DailyAssistantWidget />
            </WidgetGate>
          ) : null
        }
      />
    </div>
  );

  const startContent = {
    everyday: renderStartContent("everyday"),
    home: renderStartContent("home"),
    shopping: renderStartContent("shopping"),
    school: renderStartContent("school"),
    vardag: renderStartContent("vardag"),
  };

  return (
    <div className="w-full min-w-0">
      <DashboardTabs
        initialSettings={initialSettings}
        startContent={startContent}
        weatherContent={weatherContent}
      />
    </div>
  );
}