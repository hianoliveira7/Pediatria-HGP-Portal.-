
import React from 'react';

interface Props {
  patient: any;
}

const MonitoringSheet: React.FC<Props> = ({ patient }) => {
  if (!patient) return null;

  const today = new Date();
  const admissionDate = new Date(patient.created_at);
  const diffTime = Math.abs(today.getTime() - admissionDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const timeSlots = Array.from({ length: 14 }).map((_, i) => " "); 

  return (
    <div className="w-full h-full bg-white text-black p-2 font-sans text-[10px] leading-tight">
      {/* HEADER */}
      <div className="border-2 border-black mb-1">
        <div className="flex border-b-2 border-black">
          <div className="w-24 flex items-center justify-center border-r-2 border-black p-2">
             {/* Logo Placeholder - Simulating the green logo from PDF */}
             <div className="text-center">
                <i className="fas fa-infinity text-3xl text-green-600"></i>
             </div>
          </div>
          <div className="flex-1">
            <div className="flex justify-between items-stretch h-full">
               <div className="flex-1 flex flex-col justify-center px-2 py-1">
                   <div className="flex items-end gap-2">
                       <span className="font-bold text-base">PACIENTE:</span> 
                       <span className="uppercase font-bold text-lg flex-1 border-b border-black border-dotted leading-none">{patient.patient_name}</span>
                   </div>
               </div>
               
               <div className="flex w-1/3">
                  <div className="flex-1 flex items-center justify-center border-l-2 border-black px-2 bg-gray-50">
                      <span className="font-bold text-sm">DI: <span className="text-xl ml-2">{diffDays}</span></span>
                  </div>
                  <div className="flex-1 border-l-2 border-black flex flex-col">
                      <div className="flex-1 flex items-center justify-center border-b border-black font-bold bg-gray-100">
                          LADO {patient.posto}
                      </div>
                      <div className="flex-[2] flex items-center justify-center font-bold text-xl">
                          LEITO: {patient.leito}
                      </div>
                  </div>
               </div>
            </div>
          </div>
        </div>
        
        <div className="flex border-b border-black items-center py-1 px-1 gap-4 text-[11px]">
           <div className="flex items-center gap-1">
              <span className="font-bold">DN:</span> <span className="w-20 border-b border-dotted border-black"></span>
           </div>
           <div className="flex items-center gap-1">
              <span className="font-bold">IDADE:</span> <span>{patient.age}</span>
           </div>
           <div className="flex items-center gap-1">
              <span className="font-bold">Altura:</span> <span>{patient.height_cm} cm</span>
           </div>
           
           <div className="flex items-center gap-1 border border-red-500 bg-red-50 px-2 py-0.5 ml-4">
              <span className="font-bold text-red-600">Peso Predito F:</span> 
              <span className="font-bold text-red-600 text-sm">{patient.peso_ideal_estimado}</span>
           </div>

           <div className="flex items-center gap-2 ml-auto mr-4">
              <span className="font-bold">VC Ideal(ml/kg):</span>
              <div className="flex border border-black divide-x divide-black">
                  <div className="px-2 font-bold text-center w-10">{patient.vc_ideal_6ml}</div>
                  <div className="px-2 font-bold text-center w-10">{patient.vc_ideal_7ml}</div>
                  <div className="px-2 font-bold text-center w-10">{patient.vc_ideal_8ml}</div>
              </div>
           </div>
           
           <div className="flex items-center gap-1">
              <span className="font-bold">Asp. Traqueal:</span> <span className="w-24 border-b border-black"></span>
           </div>
        </div>

        <div className="px-2 py-1 border-b border-black flex items-center bg-gray-50">
           <span className="font-bold mr-2">HD:</span> 
           <span className="uppercase font-bold">{patient.diagnostico}</span>
        </div>

        <div className="flex text-[9px] divide-x-2 divide-black">
           <div className="flex-1 px-1 py-1">
              <div className="flex justify-between mb-1">
                  <span>Data TOT: <strong>{formatDate(patient.data_intubacao)}</strong></span>
                  <span>Nº TOT: ____</span>
              </div>
              <div className="text-right">Nº RL: ____</div>
           </div>
           <div className="flex-1 px-1 py-1 flex flex-col justify-center">
              <div>Data Extubação: <strong>{formatDate(patient.data_extubacao)}</strong></div>
           </div>
           <div className="flex-1 px-1 py-1 flex flex-col justify-center">
              <div>Data Reintubação: <strong>{formatDate(patient.data_reintubacao)}</strong></div>
           </div>
           <div className="flex-1 px-1 py-1">
              <div className="flex justify-between mb-1">
                  <span>Data TQT: <strong>{formatDate(patient.data_tqt)}</strong></span>
              </div>
              <div className="text-right">Nº TQT: ____</div>
           </div>
        </div>
      </div>

      {/* MAIN TABLE */}
      <table className="w-full border-collapse border-2 border-black text-center table-fixed">
        <colgroup>
            <col className="w-[14%]" /> {/* Label Column */}
            {timeSlots.map((_, i) => <col key={i} className="w-auto" />)}
        </colgroup>
        <thead>
            <tr className="h-6">
                <th className="border border-black bg-gray-100 font-bold text-left px-2">DATA</th>
                {timeSlots.map((_, i) => (
                    <th key={i} className="border border-black text-[9px] font-normal italic">/ /</th>
                ))}
            </tr>
        </thead>
        <tbody>
            {/* Glasgow / Rass */}
            <tr className="h-6">
                <td className="border border-black font-bold text-left px-1 bg-gray-50">Glasgow/Rass</td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* Sedoanalgesia */}
            <tr className="h-12">
                <td className="border border-black text-left px-1 align-middle leading-tight">
                    <div className="font-bold text-[9px]">SEDOANALGESIA</div>
                    <div className="text-[7px] text-gray-600">(DORM/MIDA; FNT/PRECE; MORFL, Neurobloqueador)</div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* Hemodinamica */}
            <tr className="h-12">
                <td className="border border-black text-left px-1 align-middle leading-tight">
                    <div className="font-bold text-[9px]">HEMODINAMICA</div>
                    <div className="text-[7px] text-gray-600">(NORA/VASO, TRIDIL/NIPRID, DOBUTA, AMIOD)</div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* ATB */}
            <tr className="h-8">
                <td className="border border-black font-bold text-left px-1 bg-gray-50">Antibioticoterapia</td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* SINAIS VITAIS Header Vertical */}
            <tr>
                <td rowSpan={4} className="p-0 border border-black relative h-24">
                    <div className="flex h-full">
                        <div className="w-5 bg-gray-200 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[9px] tracking-wider">SINAIS VITAIS</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold bg-white">FC bpm</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold bg-white">SpO2%</div>
                            <div className="flex-1 flex items-center pl-1 font-bold bg-white">PA mm Hg</div>
                        </div>
                    </div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black h-8"></td>)}
            </tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-8"></td>)}</tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-8"></td>)}</tr>
            <tr className="h-0"></tr> {/* Fix for rowSpan calc quirks */}

            {/* SUPORTE VENTILATÓRIO Header Vertical */}
            <tr>
                <td rowSpan={11} className="p-0 border border-black relative">
                    <div className="flex h-full">
                        <div className="w-5 bg-gray-200 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[9px] tracking-wider">NÍVEL DE SUPORTE VENTILATÓRIO</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px] leading-none">Vent.Esp/VMI/Modo</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px] font-bold">ΔPins/ΔPSup/Vol.</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px]">FR ap / FR pcte</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px]">T. insp/fluxo</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px]">Relação I:E</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">PEEP</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px]">Sensibilidade</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">FiO2 %</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px]">VC insp/ exp. ml</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px]">VE (Vol.min)</div>
                            <div className="flex-1 flex items-center pl-1 text-[8px] font-bold">Ppico - Pmédia</div>
                        </div>
                    </div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}
            </tr>
            {Array.from({length: 10}).map((_, r) => (
                <tr key={r}>{timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}</tr>
            ))}

            {/* DESMAME */}
            <tr>
                <td rowSpan={3} className="p-0 border border-black relative">
                    <div className="flex h-full">
                        <div className="w-5 bg-gray-200 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[9px] tracking-wider">DESMAME</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">VNI</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px]">PCV → PSV</div>
                            <div className="flex-1 flex items-center pl-1 text-[8px]">PSV → TQT O2/AA</div>
                        </div>
                    </div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}
            </tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}</tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}</tr>

            {/* Jarra */}
            <tr className="h-6">
                <td className="border border-black text-left px-1 text-[8px] bg-gray-50">Jarra abast./Calefator lig</td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* HEMOGRAMA */}
            <tr>
                <td rowSpan={5} className="p-0 border border-black relative">
                    <div className="flex h-full">
                        <div className="w-5 bg-gray-200 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[9px] tracking-wider">HEMOGRAMA</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold text-[8px]">HB/HT</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold text-[8px]">LEUCOCITOS</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold text-[8px]">PLAQUETAS</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold text-[8px]">LACTATO/PCR</div>
                            <div className="flex-1 flex items-center pl-1 font-bold text-[8px]">CREA/URÉIA</div>
                        </div>
                    </div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}
            </tr>
            {Array.from({length: 4}).map((_, r) => (
                <tr key={r}>{timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}</tr>
            ))}

            {/* GASOMETRIA */}
            <tr>
                <td rowSpan={8} className="p-0 border border-black relative">
                    <div className="flex h-full">
                        <div className="w-5 bg-gray-200 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[9px] tracking-wider">GASOMETRIA ARTERIAL</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">pH</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">PaCO2</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">PaO2</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">HCO3</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">BE</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">SpO2</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[8px] font-bold">PaO2/FiO2 (IO)</div>
                            <div className="flex-1 flex items-center pl-1 font-bold">DISTÚRBIO</div>
                        </div>
                    </div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}
            </tr>
            {Array.from({length: 7}).map((_, r) => (
                <tr key={r}>{timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}</tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};

export default MonitoringSheet;
