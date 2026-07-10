*** Settings ***
    Documentation        验证 gateway.dbc 中 BatteryMsg.BatteryCurrent（电池电流）信号值 >= -500
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN BatteryMsg.BatteryCurrent 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 BatteryMsg.BatteryCurrent（电池电流）信号值 >= -500
    [Setup]    Run Keywords    Log    [TC_CAN_022] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / BatteryMsg (0x104)
    [Teardown]    Log    [TC_CAN_022] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.BatteryMsg.BatteryCurrent
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.BatteryMsg}    ${CAN.Gateway.BatteryMsg.BatteryCurrent}    >= -500
    Log    CAN.Gateway.BatteryMsg.BatteryCurrent 断言通过: >= -500

*** Keywords ***
