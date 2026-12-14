/**
 * DVB-HB_definitions.mts
 *
 *  DVB-I-tools
 *  Copyright (c) 2026, Paul Higgs
 *  BSD-2-Clause license, see LICENSE.txt file
 *
 * Definitions made in DVB BlueBook A179r2 (DVB-HB, Service discovery and delivery protocols for a DVB Home Broadcast system)
 */

export const dvbhb = new (class {
	extensionName: string = "DVB-HB"
	namespace: string = "urn:dvb:metadata:dvbhb-extensions:2023"
	// A179r2 clause 6, the device type of a Profile B DVB-HB Local Server
	HBLocalServerDeviceType: string = "urn:dvb:metadata:device:HBLocalServer:1"

	// A179r2 clause 9.2.2, table 7
	e_HBLocalServerEntity: string = "HBLocalServerEntity"
	// A179r2 clause 7.2, table 2
	e_DeviceType: string = "DeviceType"
	e_ModelName: string = "ModelName"
	e_FriendlyName: string = "FriendlyName"
	e_Manufacturer: string = "Manufacturer"
	e_ModelNumber: string = "ModelNumber"
	e_SerialNumber: string = "SerialNumber"
	e_ModelDescription: string = "ModelDescription"
})()
