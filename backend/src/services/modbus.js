const net = require('net');
const Modbus = require('jsmodbus');
const config = require('../config');

/**
 * SolarEdge SunSpec Modbus Register Map
 * Based on SunSpec Alliance Interoperability Specification
 * Inverter Model ID 101/103 (Single/Three Phase)
 *
 * All addresses are 0-based (Modbus Protocol Address).
 * SunSpec starts at 40000 (holding register base).
 */

// SunSpec layout:
//   40001-40002: "SunS" identifier
//   40003: Common Model ID (1)
//   40004: Common Model Length (65)
//   40005-40069: Common Block (65 regs)
//   40070: Inverter Model ID (101=single phase, 103=three phase)
//   40071: Inverter Model Length (50)
//   40072+: Inverter data registers
//
// jsmodbus uses 0-based addressing: SunSpec register 40001 = Modbus address 0
// So SunSpec register N = Modbus address (N - 40001)

const REGISTERS = {
    // Inverter Model (Model 101/103) - data starts at 40072
    AC_CURRENT:           40072 - 40001,  // 71: AC Total Current (A) uint16
    AC_CURRENT_A:         40073 - 40001,  // 72: AC Phase A Current (A) uint16
    AC_CURRENT_B:         40074 - 40001,  // 73: AC Phase B Current (A) uint16
    AC_CURRENT_C:         40075 - 40001,  // 74: AC Phase C Current (A) uint16
    AC_CURRENT_SF:        40076 - 40001,  // 75: AC Current Scale Factor int16

    AC_VOLTAGE_AB:        40077 - 40001,  // 76: AC Voltage Phase AB (V) uint16
    AC_VOLTAGE_BC:        40078 - 40001,  // 77: AC Voltage Phase BC (V) uint16
    AC_VOLTAGE_CA:        40079 - 40001,  // 78: AC Voltage Phase CA (V) uint16
    AC_VOLTAGE_AN:        40080 - 40001,  // 79: AC Voltage Phase AN (V) uint16
    AC_VOLTAGE_BN:        40081 - 40001,  // 80: AC Voltage Phase BN (V) uint16
    AC_VOLTAGE_CN:        40082 - 40001,  // 81: AC Voltage Phase CN (V) uint16
    AC_VOLTAGE_SF:        40083 - 40001,  // 82: AC Voltage Scale Factor int16

    AC_POWER:             40084 - 40001,  // 83: AC Power (W) int16
    AC_POWER_SF:          40085 - 40001,  // 84: AC Power Scale Factor int16

    AC_FREQUENCY:         40086 - 40001,  // 85: AC Frequency (Hz) uint16
    AC_FREQUENCY_SF:      40087 - 40001,  // 86: AC Frequency Scale Factor int16

    AC_POWER_APPARENT:    40088 - 40001,  // 87: Apparent Power (VA) int16
    AC_POWER_APPARENT_SF: 40089 - 40001,  // 88: Apparent Power Scale Factor int16

    AC_POWER_REACTIVE:    40090 - 40001,  // 89: Reactive Power (VAR) int16
    AC_POWER_REACTIVE_SF: 40091 - 40001,  // 90: Reactive Power Scale Factor int16

    AC_POWER_FACTOR:      40092 - 40001,  // 91: Power Factor (%) int16
    AC_POWER_FACTOR_SF:   40093 - 40001,  // 92: Power Factor Scale Factor int16

    AC_ENERGY_WH:         40094 - 40001,  // 93-94: AC Lifetime Energy (Wh) - 32bit acc uint32
    AC_ENERGY_WH_SF:      40096 - 40001,  // 95: AC Energy Scale Factor int16

    DC_CURRENT:           40097 - 40001,  // 96: DC Current (A) uint16
    DC_CURRENT_SF:        40098 - 40001,  // 97: DC Current Scale Factor int16

    DC_VOLTAGE:           40099 - 40001,  // 98: DC Voltage (V) uint16
    DC_VOLTAGE_SF:        40100 - 40001,  // 99: DC Voltage Scale Factor int16

    DC_POWER:             40101 - 40001,  // 100: DC Power (W) int16
    DC_POWER_SF:          40102 - 40001,  // 101: DC Power Scale Factor int16

    TEMPERATURE:          40104 - 40001,  // 103: Heat Sink Temperature (°C) int16
    TEMPERATURE_SF:       40107 - 40001,  // 106: Temperature Scale Factor int16

    STATUS:               40108 - 40001,  // 107: Operating State uint16
    STATUS_VENDOR:        40109 - 40001,  // 108: Vendor-specific Status uint16
};

// SunSpec "Not Implemented" sentinel values
const NOT_IMPLEMENTED_UINT16 = 0xFFFF;
const NOT_IMPLEMENTED_INT16 = 0x8000;
const NOT_IMPLEMENTED_ACC32 = 0;

// SolarEdge inverter status codes
const STATUS_CODES = {
    1: 'Off',
    2: 'Sleeping',
    3: 'Starting',
    4: 'Producing',  // MPPT
    5: 'Throttled',
    6: 'Shutting Down',
    7: 'Fault',
    8: 'Standby',
};

class ModbusService {
    constructor() {
        this.socket = null;
        this.client = null;
        this.connected = false;
        this.lastData = null;
        this.reconnectTimer = null;
    }

    /**
     * Check if a register value is "not implemented" (SunSpec sentinel)
     */
    isNotImplemented(value) {
        return value === NOT_IMPLEMENTED_UINT16 || value === NOT_IMPLEMENTED_INT16;
    }

    /**
     * Apply SunSpec scale factor to a raw value.
     * Returns null if the value is "not implemented".
     * Scale factor must be provided as signed integer (already resolved).
     */
    applyScaleFactor(value, scaleFactor) {
        if (this.isNotImplemented(value)) {
            return null;
        }
        return value * Math.pow(10, scaleFactor);
    }

    /**
     * Read a signed 16-bit integer from register value
     */
    toSigned16(value) {
        if (value > 32767) return value - 65536;
        return value;
    }

    /**
     * Read a 32-bit unsigned accumulator from two consecutive registers
     */
    toUint32(high, low) {
        return (high << 16) + low;
    }

    /**
     * Connect to the SolarEdge inverter via Modbus TCP
     */
    async connect() {
        return new Promise((resolve, reject) => {
            if (this.connected) {
                resolve();
                return;
            }

            const { ip, port, unitId } = config.solaredge;
            console.log(`Connecting to SolarEdge inverter at ${ip}:${port} (Unit ID: ${unitId})...`);

            this.socket = new net.Socket();
            this.client = new Modbus.client.TCP(this.socket, unitId);

            this.socket.on('connect', () => {
                console.log('Modbus TCP connected to inverter');
                this.connected = true;
                resolve();
            });

            this.socket.on('error', (err) => {
                console.error('Modbus TCP error:', err.message);
                this.connected = false;
                reject(err);
            });

            this.socket.on('close', () => {
                console.log('Modbus TCP connection closed');
                this.connected = false;
                this.scheduleReconnect();
            });

            this.socket.connect({ host: ip, port: port });
        });
    }

    /**
     * Schedule reconnection attempt
     */
    scheduleReconnect() {
        if (this.reconnectTimer) return;
        this.reconnectTimer = setTimeout(async () => {
            this.reconnectTimer = null;
            try {
                await this.connect();
            } catch (err) {
                console.error('Reconnect failed:', err.message);
            }
        }, 10000); // retry after 10 seconds
    }

    /**
     * Disconnect from inverter
     */
    disconnect() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        if (this.socket) {
            this.socket.destroy();
            this.socket = null;
            this.client = null;
            this.connected = false;
        }
    }

    /**
     * Read all inverter registers in a single block read.
     * Reads from AC_CURRENT (40072) to STATUS_VENDOR (40109) in one block
     * to ensure scale factors and values are consistent.
     */
    async readInverterData() {
        if (!this.connected) {
            try {
                await this.connect();
            } catch (err) {
                console.error('Cannot read: not connected to inverter');
                return null;
            }
        }

        try {
            const startRegister = REGISTERS.AC_CURRENT;  // 71
            const count = REGISTERS.STATUS_VENDOR - REGISTERS.AC_CURRENT + 1;  // 38

            const resp = await this.client.readHoldingRegisters(startRegister, count);
            const regs = resp.response.body.valuesAsArray;

            // Helper to get register value relative to our block start
            const reg = (addr) => regs[addr - startRegister];

            // For int16 scale factors, 0x8000 (32768) represents "Not Implemented".
            // 0xFFFF represents -1 and is a valid scale factor!
            const sf = (rawSF, defaultSF) => {
                if (rawSF === 32768) return defaultSF;
                return this.toSigned16(rawSF);
            };

            const acCurrentSF = sf(reg(REGISTERS.AC_CURRENT_SF), -2);
            const acVoltageSF = sf(reg(REGISTERS.AC_VOLTAGE_SF), -1);
            const acPowerSF = sf(reg(REGISTERS.AC_POWER_SF), -2);
            const acFreqSF = sf(reg(REGISTERS.AC_FREQUENCY_SF), -3);
            const acApparentSF = sf(reg(REGISTERS.AC_POWER_APPARENT_SF), -2);
            const acReactiveSF = sf(reg(REGISTERS.AC_POWER_REACTIVE_SF), -2);
            const acPfSF = sf(reg(REGISTERS.AC_POWER_FACTOR_SF), -2);
            const acEnergySF = sf(reg(REGISTERS.AC_ENERGY_WH_SF), 0);
            const dcCurrentSF = sf(reg(REGISTERS.DC_CURRENT_SF), -2);
            const dcVoltageSF = sf(reg(REGISTERS.DC_VOLTAGE_SF), -1);
            const dcPowerSF = sf(reg(REGISTERS.DC_POWER_SF), -2);
            const tempSF = sf(reg(REGISTERS.TEMPERATURE_SF), -2);

            // For single-phase (Model 101), AC_VOLTAGE_AN may be "not implemented".
            // Fall back to AC_VOLTAGE_AB which SolarEdge single-phase inverters provide.
            let acVoltageRaw = reg(REGISTERS.AC_VOLTAGE_AN);
            if (this.isNotImplemented(acVoltageRaw)) {
                acVoltageRaw = reg(REGISTERS.AC_VOLTAGE_AB);
            }

            const data = {
                timestamp: new Date(),

                // AC – current and voltage are unsigned, power values are signed
                ac_current: this.applyScaleFactor(reg(REGISTERS.AC_CURRENT), acCurrentSF),
                ac_voltage: this.applyScaleFactor(acVoltageRaw, acVoltageSF),
                ac_voltage_ab: this.applyScaleFactor(reg(REGISTERS.AC_VOLTAGE_AB), acVoltageSF),
                ac_power: this.applyScaleFactor(this.toSigned16(reg(REGISTERS.AC_POWER)), acPowerSF),
                ac_frequency: this.applyScaleFactor(reg(REGISTERS.AC_FREQUENCY), acFreqSF),
                ac_power_apparent: this.applyScaleFactor(this.toSigned16(reg(REGISTERS.AC_POWER_APPARENT)), acApparentSF),
                ac_power_reactive: this.applyScaleFactor(this.toSigned16(reg(REGISTERS.AC_POWER_REACTIVE)), acReactiveSF),
                ac_power_factor: this.applyScaleFactor(this.toSigned16(reg(REGISTERS.AC_POWER_FACTOR)), acPfSF),
                ac_energy_wh: this.applyScaleFactor(
                    this.toUint32(reg(REGISTERS.AC_ENERGY_WH), reg(REGISTERS.AC_ENERGY_WH + 1)),
                    acEnergySF
                ),

                // DC – current and voltage are unsigned, power is signed
                dc_current: this.applyScaleFactor(reg(REGISTERS.DC_CURRENT), dcCurrentSF),
                dc_voltage: this.applyScaleFactor(reg(REGISTERS.DC_VOLTAGE), dcVoltageSF),
                dc_power: this.applyScaleFactor(this.toSigned16(reg(REGISTERS.DC_POWER)), dcPowerSF),

                // Inverter info
                temperature: this.applyScaleFactor(this.toSigned16(reg(REGISTERS.TEMPERATURE)), tempSF),
                status: reg(REGISTERS.STATUS),
                status_vendor: reg(REGISTERS.STATUS_VENDOR),

                source: 'inverter',
            };

            // Replace null values with 0 and round to reasonable precision
            for (const key of Object.keys(data)) {
                if (data[key] === null) {
                    data[key] = 0;
                } else if (typeof data[key] === 'number' && key !== 'status' && key !== 'status_vendor') {
                    data[key] = Math.round(data[key] * 100) / 100;
                }
            }

            this.lastData = data;
            return data;

        } catch (err) {
            console.error('Modbus read error:', err.message);
            this.connected = false;
            this.scheduleReconnect();
            return null;
        }
    }

    /**
     * Get the last successfully read data
     */
    getLastData() {
        return this.lastData;
    }

    /**
     * Get human-readable status
     */
    getStatusText(code) {
        return STATUS_CODES[code] || `Unknown (${code})`;
    }
}

// Singleton
const modbusService = new ModbusService();
module.exports = modbusService;
