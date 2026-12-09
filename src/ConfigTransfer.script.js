// OFM-ConfigTransfer -- OpenKNX -- (c) 2024-2026 by Cornelius Köpp --
// SPDX-License-Identifier: AGPL-3.0-only

var uctFormatVer = "cv1";
var uctFormatVerMultiPreview = "cv1multi"; // TODO remove preview, when finale format is defined and processed
var uctGenVer = "0.1.0";
var uctGen = "uct";
var uctAppId = uctVersionInformation[0];
var uctAppVer = uctVersionInformation[1];
// var uctAppName = null;


function uctBtnExport(device, online, progress, context) {
    Log.info("OpenKNX ConfigTransfer: Handle Channel Export ...");
    var module = uctModuleOrder[device.getParameterByName(context.p_moduleSelection).value];
    var channelSource = device.getParameterByName(context.p_channelSource).value;

    var includeSelection = device.getParameterByName(context.p_exportParamSelectionSelection).value;
    var includeHidden = (includeSelection == 1);
    var includeDefault = (includeSelection == 2);

    var exportFormatSelection = device.getParameterByName(context.p_exportFormatSelection).value;
    var exportFormat = (exportFormatSelection==3) ? "" : "name";
    var multiLine = (exportFormatSelection==1);

    var param_exportOutput = device.getParameterByName(context.p_exportOutput);
    param_exportOutput.value = uctExportModuleChannelToString(device, module, channelSource, exportFormat, multiLine, includeHidden, includeDefault);
    Log.info("OpenKNX ConfigTransfer: Handle Channel Export [DONE]")
}

function uctBtnImport(device, online, progress, context) {
    Log.info("OpenKNX ConfigTransfer: Handle Channel Import ...");
    var module = null; // auto-detection; module is part of export-string!
    var channelTarget = device.getParameterByName(context.p_channelTarget).value;
    var importLine = device.getParameterByName(context.p_importLine).value.replace(/^\s+|\s+$/g, ''); // trim import
    var importCheck = context.p_importCheck ? device.getParameterByName(context.p_importCheck).value : 0; // default is no check

    var param_messageOutput = device.getParameterByName(context.p_messageOutput);
    param_messageOutput.value = uctImportModuleChannelFromString(device, module, channelTarget, importLine, importCheck);
    Log.info("OpenKNX ConfigTransfer: Handle Channel Import [DONE]");
}

function uctBtnCopy(device, online, progress, context) {
    Log.info("OpenKNX ConfigTransfer: Handle Channel Copy ...");
    var module = uctModuleOrder[device.getParameterByName(context.p_moduleSelection).value];
    var channelSource = device.getParameterByName(context.p_channelSource).value;
    var channelTarget = device.getParameterByName(context.p_channelTarget).value;
    var param_messageOutput = device.getParameterByName(context.p_messageOutput);
    param_messageOutput.value = uctCopyModuleChannel(device, module, channelSource, channelTarget);
    Log.info("OpenKNX ConfigTransfer: Handle Channel Copy [DONE]");
}

/**
  * Button-handler for swapping two channels of an OpenKNX module.
 * 
 * @param {Object} device - The device object to operate on
 * @param {Object} online -
 * @param {Object} progress - Progress tracking control
 * @param {Object} context - The given context with the following properties:
 * @param {string} [context.module] - The module to operate on, falls back to selection from device parameters
 * @param {string} [context.p_moduleSelection] - Parameter name for module selection
 * @param {number} [context.channelA] - Channel A number to swap, falls back to value from device parameters
 * @param {string} [context.p_channelA] - Parameter name for channel A
 * @param {number} [context.channelB] - Channel B number to swap, falls back to value from device parameters
 * @param {string} [context.p_channelB] - Parameter name for channel B
 * @param {string} [context.p_messageOutput] - Optional Parameter name for result message output
 * @returns {void}
 */
function uctBtnSwap(device, online, progress, context) {
    Log.info("OpenKNX ConfigTransfer: Handle Channel Swap ...");
    var module = context.module ? context.module : uctModuleOrder[device.getParameterByName(context.p_moduleSelection).value];
    var channelA = context.channelA ? context.channelA : device.getParameterByName(context.p_channelA).value;
    var channelB = context.channelB ? context.channelB : device.getParameterByName(context.p_channelB).value;
    var param_messageOutput = context.p_messageOutput ? device.getParameterByName(context.p_messageOutput) : undefined;
    var resultMessage = uctSwapModuleChannel(device, progress, module, channelA, channelB);
    if (param_messageOutput) {
        param_messageOutput.value = resultMessage;
    }
    Log.info("OpenKNX ConfigTransfer: Handle Channel Swap [DONE]");
}

function uctBtnReset(device, online, progress, context) {
    Log.info("OpenKNX ConfigTransfer: Handle Channel Reset ...");
    var module = uctModuleOrder[device.getParameterByName(context.p_moduleSelection).value];
    var channelTarget = device.getParameterByName(context.p_channelTarget).value;
    var param_messageOutput = device.getParameterByName(context.p_messageOutput);
    param_messageOutput.value = uctResetModuleChannel(device, module, channelTarget);
    Log.info("OpenKNX ConfigTransfer: Handle Channel Reset [DONE]");
}




function uctSerializeParamValue(paramValue) {
    return encodeURIComponent(paramValue);
}

function uctUnserializeParamValue(encodedParamValue) {
    return decodeURIComponent(encodedParamValue);
}

function uctCreateHeader(module, channel) {
    var version = [uctFormatVer];
    /* TODO make optional */
    /*
    version.push(uctGen);
    version.push(uctGenVer);
    */

    var pathApp = [uctHexNumberStr(uctAppId), uctHexNumberStr(uctAppVer)];
    /* TODO check inclusion of app name
    if (uctAppName) {
        pathApp.push(uctAppName);
    }
    */

    var moduleVersion = uctChannelParams[module].version;
    var pathModule = [
        module,
        ((moduleVersion != undefined) ? uctHexNumberStr(moduleVersion) : '-')
    ];

    var path =  [pathApp.join(":"), pathModule.join(":"), channel];

    var header = ["OpenKNX", version.join(":"), path.join("/")];
    return header.join(",");
}

function uctGetModuleParamsDef(module, channel) {
    var module_params = uctChannelParams[module];
    if (channel>0 && (!module_params.channels || (channel > module_params.channels))) {
        throw new Error("Kanal " + channel + " NICHT verfügbar im Modul " + module + "!");
    }
    return module_params[channel==0 ? "share" : "templ"];
}

function uctGetDeviceParameter(device, paramFullName, paramRefIdSuffix) {
    var paramObj = device.getParameterByName(paramFullName);
    var paramObjRefId = paramObj.parameterRefId;
    if (paramObjRefId.length>2 && paramObjRefId.slice(-2)!=paramRefIdSuffix) {
        paramObj = device.getParameterById(paramObjRefId.slice(0,-2) + (paramRefIdSuffix<10 ? "0":"") + paramRefIdSuffix);
    }
    return paramObj;
}

/**
 * Transform configuration of one channel to single-line string representation.
 * @param {object} device - the device object provided by ETS
 * @param {string} module - the module prefix e.g. 'LOG'
 * @param {number} channel - the channel number starting with 1; maximum range [1;99]
 * @param {string} keyFormat - ''=defindex,'name'
 * @param {boolean} includeHidden - export inactive/invisible parameters
 * @param {boolean} includeDefault - export parameters with default-value
 * @returns {string[]} - string representations of channel-configuration, different from default value each of format "{$index}={$value}"
 */
function uctExportModuleChannelToStrings(device, module, channel, keyFormat, exportHidden, exportDefault) {
    var params = uctGetModuleParamsDef(module, channel);

    var result = [];
    var errors = [];
    var exportValues = {};
    var selected = uctHardwareSelected(device);
    for (var i = 0; i < params.names.length; i++) {

        /* compact or human readable output */
        var paramKey = (keyFormat=="name") ? params.names[i] : i;

        try {
            var paramNameDef = params.names[i].split(":");
            var paramFullName = module + "_" + paramNameDef[0].replace('~', channel);
            var paramObj = uctGetDeviceParameter(device, paramFullName, (paramNameDef.length>1) ? parseInt(paramNameDef[1]) : 1);

            if (exportHidden || paramObj.isActive || uctHardwareFilterActive(device, module, channel, params.names[i], selected)) {
                var paramValue = paramObj.value;
                if (exportDefault || paramValue != params.defaults[i]) {
                    result.push(paramKey + "=" + uctSerializeParamValue(paramValue));
                    exportValues[paramKey] = paramValue;
                }
            }
        } catch (e) {
            var errMsg = "[ERR@"+paramKey + "]=" + e + ";" + e.message;
            Log.error(errMsg);
            errors.push(errMsg);
        }
    }

    // SPECIAL PATCH
    if (module == "LOG") {
        result = result.concat(uctSpecialLOG_ExportOutputParamsExtension(exportValues))
    }
    // END // SPECIAL PATCH

    if (errors.length > 0) {
        throw new Error(errors.length + " FEHLER beim Export! Details siehe ETS-Log; erster Fehler:" + errors[0]);
    }
    return result;
}

function uctSpecialLOG_ExportOutputParamsExtension(exportValues) {
    // Affected Parameters:
    // f%C%OOn       / f%C%OOff      : neither Buzzer, nor Led enabled
    // f%C%OOnBuzzer / f%C%OOffBuzzer: Buzzer enabled, but NO Led
    // f%C%OOnLed    / f%C%OOffLed   : Led enabled, but NO Buzzer
    // f%C%OOnAll    / f%C%OOffAll   : always present

    //  <4   >=4
    //   x    x   <Enum Value="0" Text="Nein"                             />
    //   x    x   <Enum Value="1" Text="Ja - Wert vorgeben"               />
    //   x    x   <Enum Value="2" Text="Ja - Wert von Eingang 1"          />
    //   x    x   <Enum Value="3" Text="Ja - Wert von Eingang 2"          />
    //   x    x   <Enum Value="9" Text="Ja - Wert eines KO"               />
    //   x    x   <Enum Value="8" Text="Ja - Wert einer Funktion"         />
    //   x    x   <Enum Value="4" Text="Ja - Read Request senden"         />
    //   x    x   <Enum Value="5" Text="Ja - 'Gerät zurücksetzen' senden" />
    //   x    -   <Enum Value="6" Text="Ja - Tonwiedegabe (Buzzer)"       />
    //   x    x   <Enum Value="7" Text="Ja - RGB-LED schalten"            />

    var resultExt = [];
    for (var i = 0; i <= 1; i++) {
        var outval = ["On", "Off"][i];
        var paramValue = exportValues["f~O" + outval + "All"];
        if (paramValue != undefined) {
            var isBuzzer = (paramValue == 6);
            var isLed = (paramValue == 7);
            if (exportValues["f~O" + outval] == undefined)
                resultExt.push("f~O" + outval            + "=" + uctSerializeParamValue((isBuzzer || isLed) ? 0 : paramValue));
            if (exportValues["f~O" + outval + "Buzzer"] == undefined)
                resultExt.push("f~O" + outval + "Buzzer" + "=" + uctSerializeParamValue((            isLed) ? 0 : paramValue));
            if (exportValues["f~O" + outval + "Led"] == undefined)
                resultExt.push("f~O" + outval + "Led"    + "=" + uctSerializeParamValue((isBuzzer         ) ? 0 : paramValue));
        }
    }
    if (resultExt.length > 0) {
        Log.info("OpenKNX ConfigTransfer: LOG-Export-Patch: " + resultExt.join("§"));
        return ["#!#!#!<4.0"].concat(resultExt);
    }
    return [];
}

/**
 * Transform configuration of one channel to single-line string representation.
 * @param {object} device - the device object provided by ETS
 * @param {string} module - the module prefix e.g. 'LOG'
 * @param {number} channel - the channel number starting with 1; maximum range [1;99]
 * @param {string} keyFormat - ''=defindex,'name'
 * @param {boolean} multiLine - defines the separator between header and param-values and end ('\n' for multiline, '§' else)
 * @param {boolean} includeHidden - export inactive/invisible parameters
 * @param {boolean} includeDefault - export parameters with default-value
 * @returns {string} - a string representation of channel-configuration, different from default value "{$index}={$value}§..§{$index}={$value}"
 */
function uctExportModuleChannelToString(device, module, channel, keyFormat, multiLine, includeHidden, includeDefault) {
    var lines = uctExportModuleChannelToStrings(device, module, channel, keyFormat, includeHidden, includeDefault);
    var hardwareLine = uctHardwareExportLine(device);
    if (hardwareLine) {
        lines.unshift(hardwareLine);
    }
    lines.push(";OpenKNX");
    var separator = multiLine ? '\n' : '§';
    return uctCreateHeader(module, channel) + separator + lines.join(separator);
}


function uctVersionToStr(ver) {
    if (typeof ver == 'string') {
        if (isNaN(ver) || isNaN(parseInt(ver))) {
            return '"' + ver + '"';
        } else {
            ver = parseInt(ver);
        }
    }
    if (typeof ver == 'number' && (ver % 1) == 0) {
        var minor = ver & 0x0f;
        var major = ver >> 4;
        return 'v' + major + '.' + minor;
    } else {
        return "" + ver;
    }
}

function uctHexNumberStr(x) {
    return "0x"+x.toString(16).toUpperCase();
}

function uctParseHeader(headerStr) {
    var header = {
        "prefix": undefined,
        "format": undefined,
        "generator": {
            "name": undefined,
            "ver": undefined
        },
        "app": {
            "id": undefined,
            "idStr": undefined,
            "ver": undefined,
            "verStr": undefined,
            "name": undefined
        },
        "modul": {
            "key": undefined,
            "ver": undefined
        },
        "channel": undefined
    };

    var headerParts = headerStr.split(",");

    // 1. check prefix
    if (headerParts[0] != "OpenKNX") {
        throw new Error('Format-Prefix ungültig! "OpenKNX" erwartet, aber "' + headerParts[0] + '" gefunden!');
    }
    header.prefix = headerParts[0];

    // 2. check format version
    if (headerParts.length < 2) {
        throw new Error('Format-Version NICHT definiert!');
    }
    var versionParts = headerParts[1].split(":");
    if (versionParts[0] == uctFormatVerMultiPreview) {
        throw new Error('Multi-Kanal Format-Version ("' + versionParts[0] + '") NICHT unterstützt! Geplant für zukünftige Versionen von Konfigurationstransfer!');
    }
    var uctFormatVerDev = "ck-dev0"; // legacy support for version id used in development and internal testing; never use in new transfer-strings; can be removed in later versions without notice!
    if (versionParts[0] != uctFormatVer && versionParts[0] != uctFormatVerDev) {
        throw new Error('Format-Version NICHT unterstützt! Version "'+uctFormatVer+'" erwartet, aber "' + versionParts[0] + '" gefunden!');
    }
    header.format = versionParts[0];

    /* ensure header completeness */
    if (headerParts.length < 3) {
        throw new Error('Kopf-Bereich unvollständig! Erwarte 3 Teile (getrennt durch ","), aber nur ' + headerParts.length + ' gefunden!');
    }

    /* TODO include generator, but can be ignored first */
    // versionParts.length>1 ? versionParts[1] : null;
    // versionParts.length>2 ? versionParts[2] : null;
    header.generator.name = null;
    header.generator.ver = null;

    var path = headerParts[2].split("/");
    if (path.length != 3) {
        throw new Error('Pfad-Angabe "'+headerParts[2]+'" ungültig! Erwarte 3 Teile (getrennt durch "/"), aber ' + path.length + ' gefunden!');
    }

    /* check app */
    var headerApp = path[0].split(":");
    /* TODO include app-check, but can be ignored first */
    header.app.idStr = headerApp[0];
    header.app.id = headerApp[0]=="*" ? null : parseInt(headerApp[0]);
    header.app.verStr = (headerApp.length>=2) ? headerApp[1] : null;
    /* TODO support different versions */
    header.app.ver = (headerApp.length>=2 && headerApp[1]!="*") ? parseInt(headerApp[1]) : null;
    header.app.name = (headerApp.length>=3) ? headerApp[2] : null;

    /* check module */
    var headerModule = path[1].split(":");
    if (headerModule.length > 2) {
        /* TODO check need of handling */
    }
    header.modul.key = headerModule[0];
    header.modul.ver = (headerModule.length>=2) ? headerModule[1] : null;

    /* check channel */
    var headerChannel = path[2];
    if (headerChannel!="*" && (headerChannel=="" || isNaN(headerChannel) || headerChannel <0 || headerChannel >99)) {
        throw new Error('Ungültige Kanal-Definition! Erlaubte Werte 0 bis 99 oder *, aber "' + headerChannel + '" gefunden!');
    }
    header.channel = headerChannel;

    return header;
}

function uctFindIndexByParamName(params, paramKey, paramRefSuffix) {
    var paramName = paramKey;

    // TODO FIXME: replace with a implementation of better runtime!
    if (paramRefSuffix==1) {
        for (var i = 0; i < params.names.length; i++) {
            if (params.names[i] == paramName) {
                return i;
            }
        }
    }
    paramName = paramName + ':' + paramRefSuffix;
    // TODO FIXME remove redundancy!
    for (var i = 0; i < params.names.length; i++) {
        if (params.names[i] == paramName) {
            return i;
        }
    }
    return -1;
}

/**
 * Restore a channel configuration from a single-line string representation.
 * @param {object} device - the device object provided by ETS
 * @param {string} module - the module prefix e.g. 'LOG'
 * @param {number} channel - the channel number starting with 1; maximum range [1;99]
 * @param {string} exportStr - a previously exported configuration in the format "{$index}={$value}§..§{$index}={$value}"
 */
function uctImportModuleChannelFromString(device, module, channel, exportStr, importCheck) {
    Log.info("OpenKNX ConfigTransfer: ImportModuleChannelFromString ...");

    var allowMissing = (importCheck == 0);

    var checkModuleVersion = (importCheck >= 1);
    var checkAppId =  (importCheck >= 7);
    var checkAppVersion = (importCheck >= 7);

    var importLines = exportStr.split("§");

    var header = uctParseHeader(importLines[0]);

    /* check for completeness */
    var importEnd = importLines[importLines.length-1];
    if (importEnd != ";OpenKNX") {
        throw new Error('Unvollständiger Transfer-String: Fehlender End-Marker ";OpenKNX"!');
    }

    /* check module */
    if (module != null && header.modul.key != module) {
        throw new Error('Modul "'+module+'" erwartet, aber "'+header.modul.key+'" gefunden!');
    }
    if (!uctChannelParams[header.modul.key]) {
        throw new Error('Modul "'+header.modul.key+'" ist NICHT Teil dieser ETS-Applikation!');
    }
    module = header.modul.key;

    var isDifferentAppId = (header.app.id != uctAppId);
    var isDifferentAppVer = (header.app.ver != uctAppVer);

    // check module version
    var versionMismatch = false;
    var headerModVerDash = (header.modul.ver=='-');
    var paramModVerUndef = (uctChannelParams[module].version==undefined);
    if (headerModVerDash || paramModVerUndef) {
        // => at least one version is missing
        if (paramModVerUndef != headerModVerDash) {
            // => not both at the same time
            versionMismatch = true;
            if (checkModuleVersion) {
                throw new Error('Einseitig unspezifische Modul-Version: ' + uctVersionToStr(uctChannelParams[module].version) + ' erwartet, aber ' + uctVersionToStr(header.modul.ver) + ' gefunden!');
            }
        } else if (!checkAppVersion && (isDifferentAppId || isDifferentAppVer)) {
            // => both at the same time
            versionMismatch = true;
            if (checkModuleVersion) {
                throw new Error('Für Modul-Version "-" ist Gleichheit nur bei identischer Applikation und Version möglich!');
            }
        }

    } else if (header.modul.ver != uctChannelParams[module].version) {
        versionMismatch = true;
        if (checkModuleVersion) {
            throw new Error('Modul-Version ' + uctVersionToStr(uctChannelParams[module].version) + ' erwartet, aber ' + uctVersionToStr(header.modul.ver) + ' gefunden!');
        }
    }

    // module version '*' is deprecated and should not longer used, but never created by export

    // check app
    // '*' will not be accepted when app should be the same
    if (checkAppId) {
        if (isDifferentAppId) {
            throw new Error('Applikation '+uctAppId+' erwartet, aber '+header.app.id+' gefunden!');
        }
        if (checkAppVersion && isDifferentAppVer) {
            throw new Error('Applikations-Version ' + uctVersionToStr(uctAppVer) + ' erwartet, aber ' + uctVersionToStr(header.app.ver) + ' gefunden!');
        }
    }


    /* allow channel auto-selection from export-string */
    if (channel == 100) {
        if (isNaN(header.channel)) {
            throw new Error('Keine explizite Kanal-Definition im Transfer-String!');
        }
        channel = header.channel;
    }
    /* channel 0 can not be imported into any other */
    if (header.channel == 0 && channel != 0) {
        throw new Error('Basiseinstellungen können nicht in einen Kanal importiert werden!');
    }
    if (header.channel != 0 && channel == 0) {
        throw new Error('Kanaleinstellungen können nicht in Basiseinstellungen importiert werden!');
    }

    var params = uctGetModuleParamsDef(module, channel);
    if (!params) {
        throw new Error('Keine Parameter definiert für Modul "'+module+'" und Kanal "'+channel+'"!');
    }

    Log.info("OpenKNX ConfigTransfer: ImportModuleChannelFromString - Prepare Param Values ...");
    var importContent = importLines.slice(1, -1);
    var merge = (importContent.length > 0 && importContent[0]=="!merge");
    if (merge) {
        importContent = importContent.slice(1);
    }
    var result = {
        'lines':[],
        'messages': 0,
        'warnings': 0,
        'errors': 0
    };
    var newValues = uctPrepareParamValues(module, params, importContent, result, merge, allowMissing);
    uctHardwareAdapt(device, module, channel, params, newValues, importContent, result);

    /* write new values */
    Log.info("OpenKNX ConfigTransfer: ImportModuleChannelFromString - Write Params ...");
    var writeClean = uctWriteParams(device, module, channel, params, newValues, result);
    if (!writeClean) {
        Log.error("OpenKNX ConfigTransfer: ImportModuleChannelFromString - Write Params produced Errors!");
    }

    Log.info("OpenKNX ConfigTransfer: ImportModuleChannelFromString [DONE]");
    var msg = module + "/" + channel + " Import ";
    if (result.errors || result.warnings) {
        if (result.errors) {
            msg = msg + "[ >>> FEHLER! <<< ]";
        } else if (result.warnings) {
            msg = msg + "[ >>> Warnungen beachten! <<< ]";
        }
        if (versionMismatch) {
            var verMsg = uctVersionToStr(header.modul.ver) + " -> " + uctVersionToStr(uctChannelParams[module].version);
            msg = msg + "\n\nMögliche Ursache: Abweichende Modulversionen\n* Quell-Version: " + verMsg + " in dieser Applikation\nRelease-Informationen des Moduls beachten.";
        } else {
            // this should never happen, with unmodified transfer-strings, and is a real error
        }
    } else if (versionMismatch) {
        msg = msg + '[OK; Version ' + uctVersionToStr(header.modul.ver) + ' -> ' + uctVersionToStr(uctChannelParams[module].version) + ']';
    } else {
        msg = msg + "[OK]";
    }
    if (result.messages) {
        msg = msg + '\n\nTransfer-String enthält Hinweise:';
    }
    if (result.lines.length) {
        msg = msg + '\n\n' + result.lines.join('\n');
    }
    return msg;
}

/**
 * Define new values for all paramters of a module channel
 * @param {string} module - the module prefix e.g. 'LOG'
 * @param {object} params - module-channel's parameter definition
 * @param {array} importContent - the entries from ConfigTransfer-string; typical case is the format 'key[:ref]=value', other possibilities are '#comment', '>msg', '!cmd'
 * @param {array} result - (output) collection of ouput-messages
 * @param {boolean} merge - `false` = overwrite and use default for all missing params, `true` = keep values of all missing params
 * @param {boolean} allowMissing - defines behaviour when unknown parameter is found: `false` = throw Error, `true` = add warning-message to result
 * @returns {array} - new param values, or `null` to keep current, by index of param-definition
 */
function uctPrepareParamValues(module, params, importContent, result, merge, allowMissing) {
    var newValues = [];
    if (merge) {
        // use empty values - to ignore in writing
        for (var i = 0; i < params.defaults.length; i++) {
            newValues[i] = null;
        }
    } else {
        // use defaults for values not defined in import
        for (var i = 0; i < params.defaults.length; i++) {
            newValues[i] = params.defaults[i];
        }
    }

    var prefix = '';

    /* use values from import */
    for (var i = 0; i < importContent.length; i++) {
        var entry = importContent[i];
        var start = entry.slice(0, 1);
        var paramValuePair = entry.split("=");
        if (start=="#") {
            // ignore comments
        } else if (start==">") {
            // output-message for user
            result.lines.push(entry);
            result.messages++;
        } else if (start=="!") {
            throw new Error('Spezial-Eintrag "'+entry+'" hier nicht unterstützt in dieser Version von ConfigTransfer!');
        } else if (start=="^") {
            // set prefix
            prefix = entry.slice(1);
        } else if (paramValuePair.length >= 2) {
            var paramPart = paramValuePair[0].split(":");
            var paramKey = prefix + paramPart[0];
            var paramRefSuffix = paramPart.length>1 ? parseInt(paramPart[1]) : 1;

            var paramIndex = -1;
            if (isNaN(paramKey)) {
                // param is given by name
                paramIndex = uctFindIndexByParamName(params, paramKey, paramRefSuffix);
            } else if (paramKey < newValues.length) {
                // valid index
                // TODO FIXME: Ensure same version!
                paramIndex = paramKey;
            } else {
                // will be ignored, ware or produce an error (depending on module and call)
            }

            if (paramIndex >=0) {
                var paramValue = uctUnserializeParamValue(paramValuePair.slice(1).join("="));
                newValues[paramIndex] = paramValue;
            } else if (uctSpecialIgnoreParamValues(module, paramKey)) {
                Log.info("OpenKNX ConfigTransfer: Ignored parameter " + module + "/" + paramKey + " (Special Handling)");
            } else if (allowMissing) {
                result.lines.push('[WARN] Unbekannter Parameter: '+ paramKey + ' ("'+entry+'")');
                result.warnings++;
            } else {
                throw new Error('Unbekannter Parameter: '+ paramKey + ' ("'+entry+'")');
            }
        } else {
            throw new Error('Ungültiger Eintrag: "'+entry+'"');
        }
    }

    return newValues;
}

function uctSpecialIgnoreParamValues(module, paramKey) {
    if (module == "LOG") { // TODO check for version?
        // "f~OOn", "f~OOnBuzzer", "f~OOnLed"
        // "f~OOff", "f~OOffBuzzer", "f~OOffLed"
        return paramKey.search(/^f~OO(n|ff)(|Buzzer|Led)$/g) > -1;
    }
    return false;
}

function uctWriteParams(device, module, channel, params, newValues, result) {
    var clean = true;
    for (var i = 0; i < params.names.length; i++) {
        var paramNameDef = params.names[i].split(":");
        var paramName = paramNameDef[0];
        var paramRefIdSuffix = (paramNameDef.length>1) ? parseInt(paramNameDef[1]) : 1;

        var paramValue = newValues[i];
        try {
            /* TODO set paramValue to channel-specific value */
            if (paramValue !=null) {
                var paramFullName = module + "_" + paramName.replace('~', channel);
                var param = uctGetDeviceParameter(device, paramFullName, paramRefIdSuffix);
                if (typeof param.value == "number") {
                    // At least in German Localisation with ',' as decimal separator:
                    // using string with '.' as decimal separator would remove decimal separtor a all
                    // parse string to number to prevent this problem
                    param.value = parseFloat(paramValue);
                } else {
                    param.value = paramValue;
                }
            }

        } catch (e) {
            var paramFullNameTempl = module + "_" + paramName;
            Log.error("Failed writing "+paramFullNameTempl+" in channel "+channel+": " + e + ":" + e.message);
            result.lines.push("[FEHLER] " + paramFullNameTempl + "=" + paramValue + " > " + e + ":" + e.message);
            result.errors++;
            clean = false;
        }
    }
    return clean;
}

/**
 * Copy the configuration from one channel to an other.
 * @param {object} device - the device object provided by ETS
 * @param {string} module
 * @param {number} channelSource
 * @param {number} channelTarget
 */
function uctCopyModuleChannel(device, module, channelSource, channelTarget) {
    if (channelTarget == channelSource) {
        throw new Error('Quell- und Ziel-Kanal dürfen NICHT identisch sein!');
    }
    /* TODO copy without serialize/deserialize */
    var exportStr = uctExportModuleChannelToString(device, module, channelSource, "", false, true);
    uctImportModuleChannelFromString(device, module, channelTarget, exportStr, 7);
    return module + "/" + channelSource + " -> " + module + "/" + channelTarget + " [OK]";
}

/**
 * Swap the configuration of two channels
 * @param {object} device - the device object provided by ETS
 * @param {string} module
 * @param {number} channelA
 * @param {number} channelB
 */
function uctSwapModuleChannel(device, progress, module, channelA, channelB) {
    if (channelB == channelA) {
        throw new Error('Zu tauschende Kanäle dürfen NICHT identisch sein!');
    }
    /* TODO check swap without serialize/deserialize */
    var exportStrA = uctExportModuleChannelToString(device, /* progress,*/ module, channelA, "", false, true, false);
    var exportStrB = uctExportModuleChannelToString(device, /* progress,*/ module, channelB, "", false, true, false);
    uctImportModuleChannelFromString(device, /* progress,*/ module, channelB, exportStrA, 7);
    uctImportModuleChannelFromString(device, /* progress,*/ module, channelA, exportStrB, 7);
    return module + "/" + channelA + " <--> " + module + "/" + channelB + " [OK]";
}

/**
 * Set channel configuration to default values.
 * LIMITATION: Default values are independent of assignments.
 * @param {object} device - the device object provided by ETS
 * @param {string} module
 * @param {number} channel
 */
function uctResetModuleChannel(device, module, channel) {
    uctImportModuleChannelFromString(device, module, channel, uctCreateHeader(module, channel) + '§' + ";OpenKNX", 7);
    return module + "/" + channel+" Reset [OK]";
}

function uctParamResetResult(input, output, context) {
    // reset `result` parameter
    output.result = '';
}

function uctParamResetSelection(input, output, context) {
    Log.info("OpenKNX ConfigTransfer: uctParamResetSelection");
    // reset `selection` parameter
    output.selection = 255;
}

function uctParamResetNothing(input, output, context) {
    // do nothing
}


/* Board dependent parameters, described by the optional hardware map `uctHardware` (generated by OGM-HardwareConfig):
 * {
 *   select:   full name of the board selection parameter,
 *   boards:   { <HW-ID>: { slot, name, ports: [label of port value 0, 1, ...], lists: { <list>: [label of value 0, ...] } } },
 *   families: [ { names: { <slot>: <parameter name of this board> }, list: <list> } ] (port selection per board; with list:
 *             the value is an entry of that port list of the board, without: a port),
 *   fillers:  [values of a board without ports that mean "no port"],
 *   filters:  [ { carrier: <RegExp source of the carrier names>, slots: { <HW-ID>: <slot of the short list> },
 *                 values: { <slot>: [values of the short list] } } ],
 *   fixes:    [ { ref: <RegExp source of the ParameterRef id>, values: { <HW-ID>: <fixed value> } } ]
 * }
 * Without the map, export and import work as before. */

var uctHardwareLinePrefix = "#hw=";

/**
 * Board selected in the device.
 * @param {object} device - the device object provided by ETS
 * @returns {object} - { hwId, board } (board null when unknown or not selected), or null without hardware map
 */
function uctHardwareSelected(device) {
    if (typeof uctHardware == "undefined" || !uctHardware || !uctHardware.select) {
        return null;
    }
    var hwId = 0;
    try {
        hwId = parseInt(device.getParameterByName(uctHardware.select).value, 10);
    } catch (e) {
        Log.error("OpenKNX ConfigTransfer: board selection " + uctHardware.select + " not readable: " + e);
        return null;
    }
    var board = uctHardware.boards[hwId];
    return { "hwId": hwId, "board": (board ? board : null) };
}

/**
 * Comment line naming the selected board, written after the header of an export.
 * @param {object} device - the device object provided by ETS
 * @returns {string} - "#hw=0x<HW-ID>", or null without hardware map or selected board
 */
function uctHardwareExportLine(device) {
    var selected = uctHardwareSelected(device);
    return (selected && selected.board) ? uctHardwareLinePrefix + uctHexNumberStr(selected.hwId) : null;
}

function uctHardwareBaseName(paramName) {
    return paramName.split(":")[0];
}

function uctHardwareIndex(params, baseName) {
    for (var i = 0; i < params.names.length; i++) {
        if (uctHardwareBaseName(params.names[i]) == baseName) {
            return i;
        }
    }
    return -1;
}

/* every ParameterRef of a parameter gets the same value: the refs share the parameter */
function uctHardwareSetAll(params, newValues, baseName, value) {
    for (var i = 0; i < params.names.length; i++) {
        if (uctHardwareBaseName(params.names[i]) == baseName) {
            newValues[i] = value;
        }
    }
}

function uctHardwareContains(list, value) {
    for (var i = 0; i < list.length; i++) {
        if (list[i] == value) {
            return true;
        }
    }
    return false;
}

function uctHardwareBoardBySlot(slot) {
    for (var hwId in uctHardware.boards) {
        if (uctHardware.boards.hasOwnProperty(hwId) && uctHardware.boards[hwId].slot == slot) {
            return uctHardware.boards[hwId];
        }
    }
    return null;
}

function uctHardwareBoardName(board) {
    return board ? board.name : "?";
}

// labels by value of a port family on a board: its port list `list` (boards[].lists), else the ports
function uctHardwareBoardPorts(board, list) {
    if (!board) {
        return [];
    }
    if (list) {
        return (board.lists && board.lists[list]) ? board.lists[list] : [];
    }
    return board.ports || [];
}

/**
 * Adapt the values of an import to the selected board (no-op without hardware map).
 * @param {object} device - the device object provided by ETS
 * @param {string} module - the module prefix e.g. 'LOG'
 * @param {number} channel - the target channel
 * @param {object} params - module-channel's parameter definition
 * @param {array} newValues - (in/out) values to write, `null` = keep
 * @param {array} importContent - the entries of the transfer string (for the "#hw=" line)
 * @param {object} result - (output) collection of output-messages
 */
function uctHardwareAdapt(device, module, channel, params, newValues, importContent, result) {
    var selected = uctHardwareSelected(device);
    if (!selected) {
        return;
    }
    var sourceHwId = null;
    for (var i = 0; i < importContent.length; i++) {
        if (importContent[i].slice(0, uctHardwareLinePrefix.length) == uctHardwareLinePrefix) {
            sourceHwId = parseInt(importContent[i].slice(uctHardwareLinePrefix.length), 16);
        }
    }
    if (sourceHwId !== null && sourceHwId != selected.hwId) {
        result.lines.push("[INFO] Quelle: " + uctHardwareBoardName(uctHardware.boards[sourceHwId]) + " -> Ziel: " + uctHardwareBoardName(selected.board));
    }
    uctHardwarePorts(params, newValues, selected, sourceHwId, result);
    if (selected.board) {
        uctHardwareFilters(device, module, channel, params, newValues, selected, result);
        uctHardwareFixes(device, module, channel, params, newValues, selected, result);
    }
}

/* port of another board: the port with the same label on the selected board */
function uctHardwarePorts(params, newValues, selected, sourceHwId, result) {
    var families = uctHardware.families || [];
    for (var f = 0; f < families.length; f++) {
        var names = families[f].names;
        var given = [];
        for (var slot in names) {
            if (!names.hasOwnProperty(slot)) {
                continue;
            }
            var idx = uctHardwareIndex(params, names[slot]);
            if (idx >= 0 && newValues[idx] != null && newValues[idx] != params.defaults[idx]) {
                given.push(parseInt(slot, 10));
            }
        }
        if (given.length == 0) {
            continue;
        }
        if (!selected.board) {
            result.lines.push("[WARN] Kein Gerät gewählt: Port " + names[given[0]] + " nicht übertragen");
            result.warnings++;
            continue;
        }
        var targetSlot = selected.board.slot;
        var targetName = names[targetSlot];
        var targetIndex = (targetName === undefined) ? -1 : uctHardwareIndex(params, targetName);
        var sourceSlot = null;
        var sourceBoard = (sourceHwId !== null) ? uctHardware.boards[sourceHwId] : null;
        if (sourceBoard) {
            // the #hw line names the source: only its slot counts; every other slot, also the one of the selected board,
            // holds a value of an earlier board (e.g. the export of channel copy and swap includes hidden parameters)
            if (sourceBoard.slot == targetSlot) {
                continue;
            }
            if (!uctHardwareContains(given, sourceBoard.slot)) {
                // no port on the source board: none on the selected board either
                if (targetIndex >= 0 && newValues[targetIndex] != null && newValues[targetIndex] != params.defaults[targetIndex]) {
                    result.lines.push("[INFO] " + targetName + ": " + uctHardwareBoardName(sourceBoard) + " hat keinen Port gewählt, " + uctHardwareBoardName(selected.board) + " auch nicht");
                    uctHardwareSetAll(params, newValues, targetName, params.defaults[targetIndex]);
                }
                continue;
            }
            sourceSlot = sourceBoard.slot;
        } else if (uctHardwareContains(given, targetSlot)) {
            // without #hw line: the value given for the selected board
            continue;
        } else if (given.length == 1) {
            sourceSlot = given[0];
            sourceBoard = uctHardwareBoardBySlot(sourceSlot);
        } else {
            result.lines.push("[WARN] Port mehrdeutig (" + given.length + " Geräte, keine #hw-Zeile): " + names[given[0]] + " nicht übertragen");
            result.warnings++;
            continue;
        }
        if (targetIndex < 0) {
            result.lines.push("[WARN] " + names[sourceSlot] + ": " + uctHardwareBoardName(selected.board) + " hat diesen Port nicht");
            result.warnings++;
            continue;
        }
        var value = parseInt(newValues[uctHardwareIndex(params, names[sourceSlot])], 10);
        if (uctHardwareContains(uctHardware.fillers || [], value)) {
            // filler of a board without ports: no port, and not valid on a board with ports
            result.lines.push("[INFO] " + targetName + ": " + uctHardwareBoardName(sourceBoard) + " hat keinen Port gewählt, " + uctHardwareBoardName(selected.board) + " auch nicht");
            uctHardwareSetAll(params, newValues, targetName, params.defaults[targetIndex]);
            continue;
        }
        var ports = uctHardwareBoardPorts(sourceBoard, families[f].list);
        var label = (value >= 0 && value < ports.length) ? ports[value] : null;
        var targetValue = value; // a value outside the port list (e.g. manual GPIO) means the same on every board
        if (label != null) {
            targetValue = -1;
            var targetPorts = uctHardwareBoardPorts(selected.board, families[f].list);
            for (var j = 0; j < targetPorts.length; j++) {
                if (targetPorts[j] === label) {
                    targetValue = j;
                }
            }
            if (targetValue < 0) {
                result.lines.push("[WARN] Port " + label + " gibt es auf " + uctHardwareBoardName(selected.board) + " nicht: " + targetName + " bitte wählen");
                result.warnings++;
                uctHardwareSetAll(params, newValues, targetName, params.defaults[targetIndex]);
                continue;
            }
        }
        uctHardwareSetAll(params, newValues, targetName, targetValue);
        if (label != null) {
            result.lines.push("[INFO] " + names[sourceSlot] + " -> " + targetName + " = " + label);
        } else {
            // no port of the list (e.g. an extra entry such as a manual setting): its meaning on another board is unknown
            result.lines.push("[WARN] " + names[sourceSlot] + " -> " + targetName + " = " + targetValue + ": kein Port der Liste, von " + uctHardwareBoardName(sourceBoard) + " übernommen - auf " + uctHardwareBoardName(selected.board) + " prüfen");
            result.warnings++;
        }
    }
}

/* filtered list: the selected board shows the short list <carrier>F<slot>, which writes the carrier; both get the value.
 * A short list outside the module's parameters (a product includes the filter for a carrier of a shared module) is
 * written by name in the device; without it its <Assign> would copy its old value back into the carrier. */
function uctHardwareFilters(device, module, channel, params, newValues, selected, result) {
    var filters = uctHardware.filters || [];
    for (var f = 0; f < filters.length; f++) {
        var targetSlot = filters[f].slots[selected.hwId];
        if (targetSlot === undefined) {
            // the selected board shows the carrier itself
            continue;
        }
        var allowed = filters[f].values[targetSlot] || [];
        var carrier = new RegExp(filters[f].carrier);
        var done = {};
        for (var i = 0; i < params.names.length; i++) {
            var base = uctHardwareBaseName(params.names[i]);
            if (done[base] || !carrier.test(base)) {
                continue;
            }
            done[base] = true;
            var listName = base + "F" + targetSlot;
            var listIndex = uctHardwareIndex(params, listName);
            if (newValues[i] == null) {
                continue;
            }
            if (listIndex < 0) {
                uctHardwareFilterByName(device, module, channel, params, newValues, i, base, listName, allowed, selected, result);
                continue;
            }
            if (uctHardwareContains(allowed, newValues[i])) {
                uctHardwareSetAll(params, newValues, base, newValues[i]);
                uctHardwareSetAll(params, newValues, listName, newValues[i]);
            } else {
                var fallback = params.defaults[listIndex];
                result.lines.push("[WARN] " + base + "=" + newValues[i] + " gibt es auf " + uctHardwareBoardName(selected.board) + " nicht: " + fallback + " gesetzt");
                result.warnings++;
                uctHardwareSetAll(params, newValues, listName, fallback);
                uctHardwareSetAll(params, newValues, base, fallback);
            }
        }
    }
}

/**
 * A carrier the selected board shows through its short list: the carrier itself is inactive there, the export still needs
 * its value (the list has no memory and an import on another board knows only the carrier).
 * @returns {boolean} - true when a filter of the selected board names this carrier and its list <carrier>F<slot> is active
 */
function uctHardwareFilterActive(device, module, channel, paramName, selected) {
    if (!selected) {
        return false;
    }
    var filters = uctHardware.filters || [];
    var base = uctHardwareBaseName(paramName);
    for (var f = 0; f < filters.length; f++) {
        var slot = filters[f].slots[selected.hwId];
        if (slot === undefined || !new RegExp(filters[f].carrier).test(base)) {
            continue;
        }
        try {
            var list = device.getParameterByName(module + "_" + (base + "F" + slot).replace("~", channel));
            if (list && list.isActive) {
                return true;
            }
        } catch (e) {
            // the device does not know the list: the carrier is not shown through it
        }
    }
    return false;
}

/* short list in the device only: the value when the list has it; else the carrier default when the list has that, else the
 * value the list holds (its own default is not known here) */
function uctHardwareFilterByName(device, module, channel, params, newValues, i, base, listName, allowed, selected, result) {
    var fullName = module + "_" + listName.replace("~", channel);
    var list = null;
    try {
        list = device.getParameterByName(fullName);
    } catch (e) {
        list = null;
    }
    if (!list) {
        result.lines.push("[WARN] " + base + "=" + newValues[i] + ": Liste " + fullName + " fehlt, Wert nicht sicher übertragen");
        result.warnings++;
        return;
    }
    var value = newValues[i];
    if (!uctHardwareContains(allowed, value)) {
        value = uctHardwareContains(allowed, params.defaults[i]) ? params.defaults[i] : list.value;
        result.lines.push("[WARN] " + base + "=" + newValues[i] + " gibt es auf " + uctHardwareBoardName(selected.board) + " nicht: " + value + " gesetzt");
        result.warnings++;
        uctHardwareSetAll(params, newValues, base, value);
    }
    try {
        list.value = (typeof list.value == "number") ? parseFloat(value) : value;
    } catch (e) {
        Log.error("Failed writing " + fullName + ": " + e + ":" + e.message);
        result.lines.push("[FEHLER] " + fullName + "=" + value + " > " + e + ":" + e.message);
        result.errors++;
    }
}

/* value fixed for the selected board (<Fix>): the import does not override it */
function uctHardwareFixes(device, module, channel, params, newValues, selected, result) {
    var fixes = uctHardware.fixes || [];
    if (fixes.length == 0) {
        return;
    }
    var patterns = [];
    for (var f = 0; f < fixes.length; f++) {
        if (fixes[f].values[selected.hwId] !== undefined) {
            patterns.push({ "ref": new RegExp(fixes[f].ref), "value": fixes[f].values[selected.hwId] });
        }
    }
    if (patterns.length == 0) {
        return;
    }
    // every ref is tested, also one without value (merge): the fix may name a ref the string leaves out
    for (var i = 0; i < params.names.length; i++) {
        var nameDef = params.names[i].split(":");
        var refId = null;
        try {
            refId = uctGetDeviceParameter(device, module + "_" + nameDef[0].replace('~', channel), (nameDef.length > 1) ? parseInt(nameDef[1]) : 1).parameterRefId;
        } catch (e) {
            continue; // reported by uctWriteParams
        }
        for (var p = 0; p < patterns.length; p++) {
            if (patterns[p].ref.test(refId)) {
                // the fix names one ParameterRef; every ref of the parameter shares the value
                for (var k = 0; k < params.names.length; k++) {
                    if (uctHardwareBaseName(params.names[k]) == nameDef[0] && newValues[k] != null && newValues[k] != patterns[p].value) {
                        result.lines.push("[INFO] " + params.names[k] + "=" + newValues[k] + ": auf " + uctHardwareBoardName(selected.board) + " fest " + patterns[p].value);
                        newValues[k] = patterns[p].value;
                    }
                }
            }
        }
    }
}

// -- OFM-ConfigTransfer //
