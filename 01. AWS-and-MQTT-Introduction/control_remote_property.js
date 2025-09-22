let device_id = Shelly.getDeviceInfo().id

let GATE_CONTROL_DEVICE = "shelly2pmg3-34cdb0773c64";
let EM_DEVICE = "shellyemg3-e4b32335f3ec";

let CONFIG = {
  VC_OPEN: "button:200",
  VC_CLOSE: "button:201",
  VC_GATE_STATE: "enum:200",
  VC_SECURITY_MODE: "boolean:200",
  VC_ALERT: "text:200",
  CHECK_TIME_PERIOD: 5 * 60,
  ENERGY_THRESHOLD: 2
}

let vcOpen = Virtual.getHandle(CONFIG.VC_OPEN)
let vcClose = Virtual.getHandle(CONFIG.VC_CLOSE)
let vcGateState = Virtual.getHandle(CONFIG.VC_GATE_STATE)
let vcSecurityMode = Virtual.getHandle(CONFIG.VC_SECURITY_MODE)
let vcAlert = Virtual.getHandle(CONFIG.VC_ALERT)

let msg_id = 0

function get_rpc(method, params) {
  return {
    id: msg_id++,
    src: "device-" + device_id,
    method: method,
    params: params
  }
}

function open_gate(ev) {
  let open_gate_rpc = get_rpc("Cover.Open", {id:0});
  MQTT.publish(GATE_CONTROL_DEVICE + "/rpc", JSON.stringify(open_gate_rpc));
}

function close_gate(ev) {
  let close_gate_rpc = get_rpc("Cover.Close", {id:0});
  MQTT.publish(GATE_CONTROL_DEVICE + "/rpc", JSON.stringify(close_gate_rpc));
}

vcOpen.on("single_push", open_gate)
vcClose.on("single_push", close_gate)

// handle gate events
function handle_gate_events(topic_name, message) {
  let msg = JSON.parse(message);
  if (msg.method === "NotifyStatus" && msg.params["cover:0"].state) {
    let new_state = msg.params["cover:0"].state;
    console.log("New gate state:", new_state);
    vcGateState.setValue(new_state);
  }
}

//subscribe for events from gate state
MQTT.subscribe(GATE_CONTROL_DEVICE + "/events/rpc", handle_gate_events)

let in_security_mode = false
vcSecurityMode.setValue(in_security_mode);

let security_timer_handle = -1;

function handle_mqtt_response(topic_name, message) {
  let msg = JSON.parse(message);
  let total_energy = 0;
  // calculate all the enery consumed for the period
  for (val of msg.result.data[0].values) {
    total_energy += val[0];
  }
  console.log("energy for last period:", total_energy)
  if (total_energy>CONFIG.ENERGY_THRESHOLD) {
    vcAlert.setValue("Energy consumed is above the threshold: " + total_energy + " Wh");
    Shelly.call("Switch.Set", {id:0, on:true});
  }
  MQTT.unsubscribe("device-" + device_id + "/rpc");
}

function security_timer() {
  // Date.now()  returns current unix time in milliseconds
  let current_ts = Math.floor(Date.now() / 1000);
  let start_ts = current_ts - CONFIG.CHECK_TIME_PERIOD;
  // construct the rpc command
  rpc_cmd = get_rpc("EM1Data.GetData", {id:0, ts:start_ts});
  console.log("RPC:", rpc_cmd)
  MQTT.subscribe("device-" + device_id + "/rpc", handle_mqtt_response);
  MQTT.publish(EM_DEVICE + "/rpc", JSON.stringify(rpc_cmd));
}

function handle_motion_events(topic_name, message) {
  let msg = JSON.parse(message);
  if (msg.method === "NotifyStatus" && msg.params["bthomesensor:201"]) {
    let new_value = msg.params["bthomesensor:201"].value;
    console.log("Motion detected:", new_value);
    if (new_value === true) {
      vcAlert.setValue("Motion detected in security mode");
      // turn on alert light
      Shelly.call("Switch.set", {id:0, on:true});
    } else {
      // no motion any more
      vcAlert.setValue("No alert");
      // turn off alert light
      Shelly.call("Switch.set", {id:0, on:false});
    }
  }
}

function handle_security_mode(event) {
  if (event.value) {
    in_security_mode = true;
    security_timer_handle = Timer.set(5000, true, security_timer);
    MQTT.subscribe(EM_DEVICE + "/events/rpc", handle_motion_events);
  } else {
    if (security_timer_handle !== -1) {
      Timer.clear(security_timer_handle);
      security_timer_handle = -1;
    }
    MQTT.unsubscribe(EM_DEVICE + "/events/rpc");
  }
}

vcSecurityMode.on("change", handle_security_mode);