let device_id = Shelly.getDeviceInfo().id;
let topic_name = device_id + "/consumption"

Shelly.addStatusHandler(function(ev){
  if (ev.component === "switch:0" &&
      ev.delta.aenergy) {
        let last_minute_energy = ev.delta.aenergy.by_minute[0];
        let ts = ev.delta.aenergy.minute_ts;
        let payload = {
          timestamp: ts,
          energy: last_minute_energy
        }
        console.log("Publishing energy metering:", payload)
        MQTT.publish(topic_name, JSON.stringify(payload));
      }
});