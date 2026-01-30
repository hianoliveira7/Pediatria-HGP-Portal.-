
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
    <div className="w-full h-full bg-white text-black p-4 font-sans text-[9px] leading-tight print:block hidden">
      {/* HEADER */}
      <div className="border-2 border-black mb-1">
        <div className="flex border-b border-black">
          <div className="w-16 flex items-center justify-center border-r border-black p-1">
             {/* Logo Placeholder */}
             <i className="fas fa-hospital text-2xl text-slate-400"></i>
          </div>
          <div className="flex-1 px-2 py-1">
            <div className="flex justify-between items-center">
               <span className="font-bold text-sm">PACIENTE: <span className="uppercase font-normal ml-2">{patient.patient_name}</span></span>
               <div className="flex gap-4">
                  <span className="font-bold">DI: <span className="font-normal">{diffDays}</span></span>
                  <div className="border-l border-black px-2">
                      <div className="font-bold">LADO {patient.posto}</div>
                      <div className="font-bold text-lg text-right">LEITO: {patient.leito}</div>
                  </div>
               </div>
            </div>
          </div>
        </div>
        
        <div className="flex border-b border-black">
           <div className="flex-1 flex gap-4 px-2 py-1 items-center">
              <span><span className="font-bold">DN:</span> ____/____/____</span>
              <span><span className="font-bold">IDADE:</span> {patient.age}</span>
              <span><span className="font-bold">Altura:</span> {patient.height_cm} cm</span>
              <span className="bg-red-100 print:bg-white px-1 border border-red-500 print:border-black font-bold text-red-600 print:text-black">Peso Predito F: {patient.peso_ideal_estimado} kg</span>
              <span className="font-bold ml-4">VC Ideal(ml/kg):</span>
              <span className="px-2">{patient.vc_ideal_6ml} (6)</span>
              <span className="px-2">{patient.vc_ideal_7ml} (7)</span>
              <span className="px-2">{patient.vc_ideal_8ml} (8)</span>
              <span className="ml-auto font-bold">Asp. Traqueal: _______</span>
           </div>
        </div>

        <div className="px-2 py-1 border-b border-black">
           <span className="font-bold">HD:</span> {patient.diagnostico}
        </div>

        <div className="flex text-[8px]">
           <div className="flex-1 border-r border-black px-1">
              Data TOT: {formatDate(patient.data_intubacao)} <span className="ml-2">Nº TOT: ____</span> <span className="ml-2">Nº RL: ____</span>
           </div>
           <div className="flex-1 border-r border-black px-1">
              Data Extubação: {formatDate(patient.data_extubacao)}
           </div>
           <div className="flex-1 border-r border-black px-1">
              Data Reintubação: {formatDate(patient.data_reintubacao)}
           </div>
           <div className="flex-1 px-1">
              Data TQT: {formatDate(patient.data_tqt)} <span className="ml-2">Nº TQT: ____</span>
           </div>
        </div>
      </div>

      {/* MAIN TABLE */}
      <table className="w-full border-collapse border-2 border-black text-center table-fixed">
        <colgroup>
            <col className="w-[12%]" /> {/* Label Column */}
            {timeSlots.map((_, i) => <col key={i} className="w-auto" />)}
        </colgroup>
        <thead>
            <tr className="h-6">
                <th className="border border-black bg-gray-200 print:bg-gray-100 font-bold">DATA</th>
                {timeSlots.map((_, i) => (
                    <th key={i} className="border border-black text-[8px] font-normal">/</th>
                ))}
            </tr>
        </thead>
        <tbody>
            {/* Glasgow / Rass */}
            <tr className="h-6">
                <td className="border border-black font-bold text-left px-1">Glasgow/Rass</td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* Sedoanalgesia */}
            <tr className="h-16">
                <td className="border border-black text-left px-1 align-middle">
                    <div className="font-bold text-[8px]">SEDOANALGESIA</div>
                    <div className="text-[7px] leading-tight text-gray-600 print:text-black">(DORM/MIDA; FNT/PRECE; MORFL, Neurobloqueador)</div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* Hemodinamica */}
            <tr className="h-16">
                <td className="border border-black text-left px-1 align-middle">
                    <div className="font-bold text-[8px]">HEMODINAMICA</div>
                    <div className="text-[7px] leading-tight text-gray-600 print:text-black">(NORA/VASO, TRIDIL/NIPRID, DOBUTA, AMIOD)</div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* ATB */}
            <tr className="h-8">
                <td className="border border-black font-bold text-left px-1">Antibioticoterapia</td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* SINAIS VITAIS Header Vertical */}
            <tr>
                <td rowSpan={4} className="p-0 border border-black relative h-24">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-4 h-full bg-gray-200 print:bg-gray-100 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[8px] tracking-widest">SINAIS VITAIS</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">FC bpm</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">SpO2%</div>
                            <div className="flex-1 border-black flex items-center pl-1 font-bold">PA mm Hg</div>
                        </div>
                    </div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black h-8"></td>)}
            </tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-8"></td>)}</tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-8"></td>)}</tr>
            <tr className="h-0"></tr> {/* Fix for rowSpan calc */}

            {/* SUPORTE VENTILATÓRIO Header Vertical */}
            <tr>
                <td rowSpan={11} className="p-0 border border-black relative">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-4 h-full bg-gray-200 print:bg-gray-100 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[8px] tracking-widest">NÍVEL DE SUPORTE VENTILATÓRIO</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">Vent.Esp/VMI/Modo</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">ΔPins/ΔPSup/Vol.</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">FR ap / FR pcte</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">T. insp/fluxo</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">Relação I:E</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">PEEP</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">Sensibilidade</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">FiO2 %</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">VC insp/ exp. ml</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">VE (Vol.min)</div>
                            <div className="flex-1 border-black flex items-center pl-1 text-[7px]">Ppico - Pmédia</div>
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
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-4 h-full bg-gray-200 print:bg-gray-100 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[8px] tracking-widest">DESMAME</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">VNI</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px]">PCV → PSV</div>
                            <div className="flex-1 border-black flex items-center pl-1 text-[7px]">PSV → TQT O2/AA</div>
                        </div>
                    </div>
                </td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}
            </tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}</tr>
            <tr>{timeSlots.map((_, i) => <td key={i} className="border border-black h-6"></td>)}</tr>

            {/* Jarra */}
            <tr className="h-6">
                <td className="border border-black text-left px-1 text-[8px]">Jarra abast./Calefator lig</td>
                {timeSlots.map((_, i) => <td key={i} className="border border-black"></td>)}
            </tr>

            {/* HEMOGRAMA */}
            <tr>
                <td rowSpan={5} className="p-0 border border-black relative">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-4 h-full bg-gray-200 print:bg-gray-100 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[8px] tracking-widest">HEMOGRAMA</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">HB/HT</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">LEUCOCITOS</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">PLAQUETAS</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">LACTATO/PCR</div>
                            <div className="flex-1 border-black flex items-center pl-1 font-bold">CREA/URÉIA</div>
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
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-4 h-full bg-gray-200 print:bg-gray-100 border-r border-black flex items-center justify-center">
                            <span className="-rotate-90 whitespace-nowrap font-bold text-[8px] tracking-widest">GASOMETRIA ARTERIAL</span>
                        </div>
                        <div className="flex-1 flex flex-col h-full">
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">pH</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">PaCO2</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">PaO2</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">HCO3</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">BE</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 font-bold">SpO2</div>
                            <div className="flex-1 border-b border-black flex items-center pl-1 text-[7px] font-bold">PaO2/FiO2 (IO)</div>
                            <div className="flex-1 border-black flex items-center pl-1 font-bold">DISTÚRBIO</div>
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
