*** Settings ***
    Documentation        验证 gateway.dbc 中 BatteryMsg.BatteryVoltage（电池电压）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN BatteryMsg.BatteryVoltage 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 BatteryMsg.BatteryVoltage（电池电压）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_021] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / BatteryMsg (0x104)
    [Teardown]    Log    [TC_CAN_021] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.BatteryMsg.BatteryVoltage
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.BatteryMsg}    ${CAN.Gateway.BatteryMsg.BatteryVoltage}    >= 0
    Log    CAN.Gateway.BatteryMsg.BatteryVoltage 断言通过: >= 0

*** Keywords ***
