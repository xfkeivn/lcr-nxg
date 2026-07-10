*** Settings ***
    Documentation        验证 gateway.dbc 中 BatteryMsg.SOC（荷电状态）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN BatteryMsg.SOC 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 BatteryMsg.SOC（荷电状态）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_023] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / BatteryMsg (0x104)
    [Teardown]    Log    [TC_CAN_023] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.BatteryMsg.SOC
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.BatteryMsg}    ${CAN.Gateway.BatteryMsg.SOC}    >= 0
    Log    CAN.Gateway.BatteryMsg.SOC 断言通过: >= 0

*** Keywords ***
